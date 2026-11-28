import re
import requests
from pathlib import Path
from typing import Dict, Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from youtube_transcript_api import (
    YouTubeTranscriptApi,
    TranscriptsDisabled,
    YouTubeTranscriptApiException,
)
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_community.vectorstores import FAISS
from langchain_core.prompts import PromptTemplate
from langchain_groq import ChatGroq
from langchain_google_genai import GoogleGenerativeAIEmbeddings
from langchain_core.runnables import RunnableParallel, RunnablePassthrough, RunnableLambda
from langchain_core.output_parsers import StrOutputParser

# Load environment variables (.env)
load_dotenv()

app = FastAPI(title="YouTube Chatbot API", version="1.0.0")

# Enable CORS for Chrome Extensions and local clients
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory chain cache by video_id
chain_cache: Dict[str, Any] = {}


class ChatRequest(BaseModel):
    video_id: str
    question: str


class ChatResponse(BaseModel):
    video_id: str
    question: str
    answer: str


def fetch_transcript(video_id: str) -> str:
    """Fetch transcript using custom browser headers to avoid IP blocks."""
    session = requests.Session()
    session.headers.update({
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) "
            "Chrome/120.0.0.0 Safari/537.36"
        )
    })
    ytt_api = YouTubeTranscriptApi(http_client=session)
    transcript_list = ytt_api.fetch(video_id, languages=["en"])
    return " ".join(chunk.text for chunk in transcript_list)


def format_docs(retrieved_docs):
    return "\n\n".join(doc.page_content for doc in retrieved_docs)


def get_or_create_chain(video_id: str):
    """Retrieve existing RAG chain or build a new one using local FAISS cache."""
    if video_id in chain_cache:
        return chain_cache[video_id]

    cache_dir = Path(__file__).resolve().parent / "faiss_index" / video_id
    embeddings = GoogleGenerativeAIEmbeddings(model="gemini-embedding-2")

    if (cache_dir / "index.faiss").exists() and (cache_dir / "index.pkl").exists():
        vector_store = FAISS.load_local(
            str(cache_dir),
            embeddings,
            allow_dangerous_deserialization=True,
        )
    else:
        try:
            transcript_text = fetch_transcript(video_id)
        except TranscriptsDisabled:
            raise HTTPException(status_code=400, detail="Transcripts are disabled for this video.")
        except YouTubeTranscriptApiException as e:
            raise HTTPException(status_code=400, detail=f"Could not retrieve transcript: {str(e)}")
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Transcript fetch error: {str(e)}")

        splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
        chunks = splitter.create_documents([transcript_text])
        vector_store = FAISS.from_documents(chunks, embeddings)
        vector_store.save_local(str(cache_dir))

    retriever = vector_store.as_retriever(search_type="similarity", search_kwargs={"k": 4})
    llm = ChatGroq(model="openai/gpt-oss-20b", temperature=0.2)

    prompt = PromptTemplate(
        template="""You are an intelligent YouTube video assistant.
Answer the question accurately based ONLY on the video transcript context below.
If the context does not contain enough information, truthfully state that you do not know.

Context:
{context}

Question: {question}
Answer:""",
        input_variables=["context", "question"],
    )

    parallel_chain = RunnableParallel({
        "context": retriever | RunnableLambda(format_docs),
        "question": RunnablePassthrough(),
    })

    parser = StrOutputParser()
    chain = parallel_chain | prompt | llm | parser

    chain_cache[video_id] = chain
    return chain


@app.get("/api/health")
def health():
    return {"status": "ok", "cached_videos": list(chain_cache.keys())}


@app.post("/api/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest):
    video_id = req.video_id.strip()
    question = req.question.strip()

    if not video_id:
        raise HTTPException(status_code=400, detail="video_id is required.")
    if not question:
        raise HTTPException(status_code=400, detail="question is required.")

    chain = get_or_create_chain(video_id)
    try:
        answer = chain.invoke(question)
        return ChatResponse(video_id=video_id, question=question, answer=answer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Inference error: {str(e)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host="127.0.0.1", port=8000, reload=True)
