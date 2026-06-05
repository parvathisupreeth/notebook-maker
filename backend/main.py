import os
import re
import urllib.parse
from typing import Optional, List, Dict, Any
from fastapi import FastAPI, HTTPException, Body, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from youtube_transcript_api import YouTubeTranscriptApi
import google.generativeai as genai
import openai
import pypdf

app = FastAPI(title="Ultra-Realistic Handwritten Study Notes Generator API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class TranscriptRequest(BaseModel):
    url: str

class GenerateNotesRequest(BaseModel):
    content: str
    api_provider: str  # "gemini", "openai"
    api_key: str
    model: Optional[str] = None

class HeuristicNotesRequest(BaseModel):
    content: str

# Extract YouTube Video ID
def get_video_id(url: str) -> Optional[str]:
    parsed_url = urllib.parse.urlparse(url)
    if parsed_url.hostname in ('youtu.be', 'www.youtu.be'):
        return parsed_url.path[1:]
    if parsed_url.hostname in ('youtube.com', 'www.youtube.com', 'm.youtube.com'):
        if parsed_url.path == '/watch':
            p = urllib.parse.parse_qs(parsed_url.query)
            return p.get('v', [None])[0]
        if parsed_url.path.startswith(('/embed/', '/v/')):
            return parsed_url.path.split('/')[2]
    match = re.search(r'(?:v=|\/)([0-9A-Za-z_-]{11}).*', url)
    if match:
        return match.group(1)
    return None

@app.post("/api/transcript")
async def get_transcript(request: TranscriptRequest):
    video_id = get_video_id(request.url)
    if not video_id:
        raise HTTPException(status_code=400, detail="Invalid YouTube URL. Could not extract Video ID.")
    
    try:
        transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)
        try:
            transcript = transcript_list.find_transcript(['en'])
        except Exception:
            transcript = next(iter(transcript_list))
        
        data = transcript.fetch()
        full_text = " ".join([item['text'] for item in data])
        return {"video_id": video_id, "transcript": full_text}
    except Exception as e:
        raise HTTPException(
            status_code=500, 
            detail=f"Could not fetch transcript: {str(e)}. Please try pasting your notes directly."
        )

# PDF text extraction endpoint
@app.post("/api/pdf")
async def upload_pdf(file: UploadFile = File(...)):
    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="File must be a PDF document.")
    
    try:
        reader = pypdf.PdfReader(file.file)
        full_text = ""
        for page_num, page in enumerate(reader.pages):
            text = page.extract_text()
            if text:
                full_text += text + "\n"
        
        if not full_text.strip():
            raise HTTPException(status_code=400, detail="No readable text found inside the PDF file.")
            
        return {"filename": file.filename, "text": full_text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDF parsing failed: {str(e)}")

# Rule-Based Heuristic Parser (Local Offline Mode)
def heuristic_parse_text(content: str) -> Dict[str, Any]:
    # Clean spacing
    content = re.sub(r'\s+', ' ', content).strip()
    
    # Extract chapter title
    words = content.split()
    chapter_title = " ".join(words[:4]).title()
    if len(chapter_title) > 50:
        chapter_title = chapter_title[:47] + "..."
    if not chapter_title:
        chapter_title = "Study Revision Notes"
        
    # Split content into sentences
    sentences = re.split(r'(?<=[.!?])\s+', content)
    sentences = [s.strip() for s in sentences if s.strip()]
    if not sentences:
        sentences = [content]
        
    sections = []
    current_section_heading = "Core Concepts Overview"
    current_items = []
    
    # List of keywords to trigger new sections
    section_triggers = {
        "introduction": "Introduction & Overview",
        "basics": "Fundamental Principles",
        "concept": "Core Concepts",
        "definition": "Key Terminology",
        "formula": "Formulas & Mathematical Models",
        "equation": "Formulas & Mathematical Models",
        "example": "Practical Applications",
        "mechanism": "Working Mechanism",
        "process": "Step-by-Step Flow",
        "difference": "Key Comparisons",
        "comparison": "Key Comparisons",
        "summary": "Summary & Takeaways",
        "conclusion": "Summary & Takeaways",
    }
    
    for idx, sent in enumerate(sentences):
        sent_lower = sent.lower()
        
        # Check if we should trigger a new section based on keywords
        triggered_heading = None
        for kw, title in section_triggers.items():
            if kw in sent_lower:
                triggered_heading = title
                break
                
        # Also split if current section gets too long (e.g. 7 items) to maintain notebook page aesthetics
        if triggered_heading or len(current_items) >= 7:
            if current_items:
                sections.append({
                    "heading": current_section_heading,
                    "items": current_items
                })
            current_section_heading = triggered_heading or f"Concept Exploration {len(sections) + 1}"
            current_items = []
            
        # Classify the item
        item_type = "bullet"
        callout_type = None
        diagram_data = None
        highlights = []
        
        # Heuristics: extract formulas / equations
        math_matches = re.findall(r'\b[A-Za-z0-9_]+\s*=\s*[A-Za-z0-9_\s\+\-\*\/\^]+', sent)
        for m in math_matches:
            highlights.append(m.strip())
            
        # Extract dates / numbers / percentages
        num_matches = re.findall(r'\b\d+(?:\.\d+)?%?\b', sent)
        for num in num_matches:
            if len(num) >= 2:
                highlights.append(num)
                
        # Extract acronyms / UPPERCASE keywords
        upper_matches = re.findall(r'\b[A-Z]{2,10}\b', sent)
        for u in upper_matches:
            highlights.append(u)
            
        # Rule-based classification
        if any(w in sent_lower for w in ["defined as", "refers to", "means", "is the process of", "is called"]):
            item_type = "definition"
            # Try to grab the subject at the start of definition
            sub_match = re.match(r'^([A-Z][a-zA-Z\s]{2,20})\b\s+(?:is defined as|refers to|means|is the process of|is called)', sent)
            if sub_match:
                highlights.append(sub_match.group(1).strip())
        elif any(w in sent_lower for w in ["law of", "principle of", "theorem"]):
            item_type = "law"
            law_match = re.search(r'\b((?:law|principle|theorem) of [A-Za-z\s]{2,20})\b', sent, re.IGNORECASE)
            if law_match:
                highlights.append(law_match.group(1).strip())
        elif any(w in sent_lower for w in ["important", "remember", "mistake", "error", "exam", "warning", "trick"]):
            item_type = "callout"
            if any(w in sent_lower for w in ["mistake", "error", "warning"]):
                callout_type = "mistake"
            elif any(w in sent_lower for w in ["trick", "mnemonic"]):
                callout_type = "trick"
            elif any(w in sent_lower for w in ["exam", "test", "question"]):
                callout_type = "exam"
            else:
                callout_type = "revision"
        elif any(w in sent_lower for w in ["step 1", "step 2", "firstly", "secondly", "finally"]):
            # Split sentence into simple flowchart nodes
            item_type = "diagram"
            raw_nodes = [s.strip() for s in re.split(r'\b(?:then|next|after that|firstly|secondly|finally)\b', sent, flags=re.IGNORECASE)]
            raw_nodes = [n for n in raw_nodes if len(n) > 4]
            if len(raw_nodes) >= 2:
                nodes = []
                for node in raw_nodes[:4]:
                    # Keep nodes short (first 3 words)
                    node_words = node.split()[:3]
                    nodes.append(" ".join(node_words))
                diagram_data = {
                    "title": "Process Sequence",
                    "nodes": nodes,
                    "edges": [{"from": nodes[i], "to": nodes[i+1]} for i in range(len(nodes)-1)]
                }
            else:
                item_type = "bullet"
                
        # Deduplicate and limit highlights
        highlights = list(set(highlights))[:3]
        
        item = {
            "type": item_type,
            "text": sent,
            "highlights": highlights
        }
        if callout_type:
            item["callout_type"] = callout_type
        if diagram_data:
            item["diagram_data"] = diagram_data
            
        current_items.append(item)
        
    # Add final section
    if current_items:
        sections.append({
            "heading": current_section_heading,
            "items": current_items
        })
        
    return {
        "chapter_title": chapter_title,
        "sections": sections
    }

@app.post("/api/heuristic-notes")
async def generate_heuristic_notes(request: HeuristicNotesRequest):
    if not request.content.strip():
        raise HTTPException(status_code=400, detail="Content cannot be empty.")
    try:
        notes_json = heuristic_parse_text(request.content)
        return notes_json
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Heuristic parser failed: {str(e)}")

@app.post("/api/generate-notes")
async def generate_notes(request: GenerateNotesRequest):
    if not request.api_key:
        raise HTTPException(status_code=400, detail="API Key is required.")

    system_prompt = (
        "You are an elite, top-scoring student who creates extremely clear, visually structured, "
        "and highly organized revision notes from lecture material/transcripts.\n\n"
        "Your task is to convert the provided source content into structured study notes. "
        "You MUST keep 100% factual accuracy, not skip any important formulas, laws, definitions, "
        "or dates, and strictly base your answer on the input content without adding outside facts.\n\n"
        "Format the output strictly as a JSON object with the following schema:\n"
        "{\n"
        "  \"chapter_title\": \"Name of the overall chapter or main topic\",\n"
        "  \"sections\": [\n"
        "    {\n"
        "      \"heading\": \"Section title (Main concept or heading)\",\n"
        "      \"items\": [\n"
        "        {\n"
        "          \"type\": \"bullet\" | \"definition\" | \"theorem\" | \"law\" | \"callout\" | \"diagram\" | \"table\",\n"
        "          \"text\": \"Explanatory text. Break definitions, laws, and concepts into very short, concise sentences.\",\n"
        "          \"highlights\": [\"exact word or short phrase from text to highlight\", ...],\n"
        "          \"callout_type\": \"exam\" | \"mistake\" | \"trick\" | \"topic\" | \"revision\" | \"weightage\", // ONLY if type is callout\n"
        "          \"table_data\": { // ONLY if type is table\n"
        "            \"headers\": [\"Col 1\", \"Col 2\", ...],\n"
        "            \"rows\": [[\"val 1\", \"val 2\"], [\"val 3\", \"val 4\"], ...]\n"
        "          },\n"
        "          \"diagram_data\": { // ONLY if type is diagram\n"
        "            \"title\": \"Title of the diagram\",\n"
        "            \"nodes\": [\"Node 1\", \"Node 2\", \"Node 3\", ...],\n"
        "            \"edges\": [\n"
        "              {\"from\": \"Node 1\", \"to\": \"Node 2\", \"label\": \"optional transition text\"}\n"
        "            ]\n"
        "          }\n"
        "        },\n"
        "        ...\n"
        "      ]\n"
        "    },\n"
        "    ...\n"
        "  ]\n"
        "}\n\n"
        "CRITICAL RULES:\n"
        "1. type 'bullet': standard notebook explanations or points.\n"
        "2. type 'definition', 'theorem', or 'law': core statements.\n"
        "3. type 'callout': special exam-oriented callout box. Choose 'callout_type' appropriately.\n"
        "4. type 'diagram': generate simple flowcharts or block diagrams by specifying the sequence of nodes and their connections.\n"
        "5. type 'table': use this to represent lists of comparisons or values.\n"
        "6. 'highlights': Pick 1 to 4 key terms, formulas, equations, or dates from the item's 'text' that are absolutely critical. Make sure they are exact substrings of the text.\n"
        "7. Ensure the flow of sections is logical and covers the entire material. Keep descriptions detailed yet formatted."
    )

    try:
        if request.api_provider == "gemini":
            genai.configure(api_key=request.api_key)
            model_name = request.model or "gemini-1.5-flash"
            model = genai.GenerativeModel(
                model_name=model_name,
                system_instruction=system_prompt
            )
            response = model.generate_content(
                request.content,
                generation_config={"response_mime_type": "application/json"}
            )
            return response.text

        elif request.api_provider == "openai":
            client = openai.OpenAI(api_key=request.api_key)
            model_name = request.model or "gpt-4o-mini"
            response = client.chat.completions.create(
                model=model_name,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": request.content}
                ],
                response_format={"type": "json_object"}
            )
            return response.choices[0].message.content
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported API Provider: {request.api_provider}")
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI Generation failed: {str(e)}")

# Mount the static files for the frontend
frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend"))
if not os.path.exists(frontend_dir):
    os.makedirs(frontend_dir)

app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
