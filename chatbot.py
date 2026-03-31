import os
import uuid
import shutil
from fastapi import FastAPI, Request, Depends, Form, Body, HTTPException, File, UploadFile
from fastapi.responses import HTMLResponse, RedirectResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from dotenv import load_dotenv
from groq import Groq
from bson import ObjectId
from datetime import datetime

from db import chat_collection, user_collection
from auth import hash_password, verify_password, create_token, get_current_user

load_dotenv()

app = FastAPI()
client = Groq(api_key=os.getenv("GROQ_API_KEY"))

# Create necessary directories
os.makedirs("static/js", exist_ok=True)
os.makedirs("static/css", exist_ok=True)
os.makedirs("static/uploads", exist_ok=True)

app.mount("/static", StaticFiles(directory="static"), name="static")
templates = Jinja2Templates(directory="templates")

# ================= AUTH PAGES =================

@app.get("/login", response_class=HTMLResponse)
def login_page(request: Request):
    return templates.TemplateResponse("login.html", {"request": request})


@app.get("/register", response_class=HTMLResponse)
def register_page(request: Request):
    return templates.TemplateResponse("register.html", {"request": request})


@app.post("/register")
def register(
    email: str = Form(...),
    password: str = Form(...)
):
    if user_collection.find_one({"email": email}):
        return JSONResponse({"error": "User already exists"}, status_code=400)

    user_collection.insert_one({
        "email": email,
        "password": hash_password(password)
    })

    return RedirectResponse("/login", status_code=302)


@app.post("/login")
def login(
    email: str = Form(...),
    password: str = Form(...)
):
    user = user_collection.find_one({"email": email})

    if not user or not verify_password(password, user["password"]):
        return JSONResponse({"error": "Invalid credentials"}, status_code=401)

    token = create_token({"sub": email})

    response = RedirectResponse("/", status_code=302)
    response.set_cookie("token", token, httponly=True)
    return response


@app.get("/logout")
def logout():
    response = RedirectResponse("/login", status_code=302)
    response.delete_cookie("token")
    return response


# ================= CHAT UI =================

@app.get("/", response_class=HTMLResponse)
@app.get("/chat", response_class=HTMLResponse)
def home(request: Request):
    token = request.cookies.get("token")
    if not token:
        return RedirectResponse("/login")
    
    try:
        user = get_current_user(request)
    except:
        return RedirectResponse("/login")

    return templates.TemplateResponse(
        "chat.html",
        {"request": request, "user": user}
    )


# ================= CHAT API =================

@app.get("/chats")
def list_chats(user=Depends(get_current_user)):
    # Find active (not archived) chats, sorted by pinned then date
    chats = list(chat_collection.find(
        {"user": user["email"], "is_archived": {"$ne": True}},
        {"messages": 0}
    ).sort([("is_pinned", -1), ("created_at", -1)]))

    # Also include archived chats if needed (or separate endpoint)
    # archived = list(chat_collection.find({"user": user["email"], "is_archived": True}, {"messages": 0}))

    for c in chats:
        c["_id"] = str(c["_id"])
    
    return chats


@app.post("/upload-image")
async def upload_image(file: UploadFile = File(...), user=Depends(get_current_user)):
    file_ext = file.filename.split(".")[-1]
    filename = f"{uuid.uuid4()}.{file_ext}"
    filepath = os.path.join("static/uploads", filename)
    
    with open(filepath, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    return {"url": f"/static/uploads/{filename}"}


import base64

def encode_image(image_path):
    with open(image_path, "rb") as image_file:
        return base64.b64encode(image_file.read()).decode('utf-8')

@app.post("/chat")
def chat_api(
    request: Request,
    message: str = Body(..., embed=True),
    image: str | None = Body(None, embed=True),
    chat_id: str | None = Body(None, embed=True),
    user=Depends(get_current_user)
):
    if not chat_id:
        chat = {
            "user": user["email"],
            "title": message[:30] + ("..." if len(message) > 30 else "") if message else "Image Chat",
            "messages": [],
            "is_pinned": False,
            "is_archived": False,
            "created_at": datetime.utcnow()
        }
        result = chat_collection.insert_one(chat)
        chat_id = str(result.inserted_id)
        new_chat = True
    else:
        new_chat = False

    # 🔹 Save user message
    user_msg = {"role": "user", "content": message, "created_at": datetime.utcnow()}
    if image:
        user_msg["image"] = image

    chat_collection.update_one(
        {"_id": ObjectId(chat_id)},
        {"$push": {"messages": user_msg}}
    )

    this_chat = chat_collection.find_one({"_id": ObjectId(chat_id)})
    
    # 🔹 Prepare history for Groq
    history = []
    for m in this_chat.get("messages", []):
        history.append({"role": m["role"], "content": m["content"]})

    try:
        ai_response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=history
        )
        reply = ai_response.choices[0].message.content
    except Exception as e:
        reply = f"Error: {str(e)}"

    # 🔹 Save assistant message
    chat_collection.update_one(
        {"_id": ObjectId(chat_id)},
        {"$push": {"messages": {"role": "assistant", "content": reply, "created_at": datetime.utcnow()}}}
    )

    return {
        "chat_id": chat_id,
        "reply": reply,
        "new_chat": new_chat,
        "title": this_chat["title"]
    }


@app.get("/chat/{chat_id}")
def get_chat(chat_id: str, user=Depends(get_current_user)):
    try:
        chat = chat_collection.find_one({"_id": ObjectId(chat_id), "user": user["email"]})
    except:
        raise HTTPException(status_code=400, detail="Invalid Chat ID")

    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")

    chat["_id"] = str(chat["_id"])
    return chat

@app.post("/rename-chat")
def rename_chat(chat_id: str = Body(..., embed=True), title: str = Body(..., embed=True), user=Depends(get_current_user)):
    chat_collection.update_one(
        {"_id": ObjectId(chat_id), "user": user["email"]},
        {"$set": {"title": title}}
    )
    return {"status": "ok"}

@app.post("/delete-chat")
def delete_chat(chat_id: str = Body(..., embed=True), user=Depends(get_current_user)):
    chat_collection.delete_one({"_id": ObjectId(chat_id), "user": user["email"]})
    return {"status": "ok"}

@app.post("/pin-chat")
def pin_chat(chat_id: str = Body(..., embed=True), user=Depends(get_current_user)):
    chat = chat_collection.find_one({"_id": ObjectId(chat_id), "user": user["email"]})
    if chat:
        chat_collection.update_one(
            {"_id": ObjectId(chat_id)},
            {"$set": {"is_pinned": not chat.get("is_pinned", False)}}
        )
    return {"status": "ok"}

@app.post("/archive-chat")
def archive_chat(chat_id: str = Body(..., embed=True), user=Depends(get_current_user)):
    chat = chat_collection.find_one({"_id": ObjectId(chat_id), "user": user["email"]})
    if chat:
        chat_collection.update_one(
            {"_id": ObjectId(chat_id)},
            {"$set": {"is_archived": not chat.get("is_archived", False)}}
        )
    return {"status": "ok"}

@app.post("/new-chat")
def create_new_chat(user=Depends(get_current_user)):
    chat = {
        "user": user["email"],
        "title": "New Chat",
        "messages": [],
        "is_pinned": False,
        "is_archived": False,
        "created_at": datetime.utcnow()
    }
    result = chat_collection.insert_one(chat)
    return {"chat_id": str(result.inserted_id)}
