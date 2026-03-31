# 🤖 AI Chatbot Application (FastAPI + Groq API)

A backend-driven AI chatbot application built using FastAPI that provides secure user authentication and real-time conversational responses. The chatbot uses Groq API to generate intelligent replies and MongoDB to store user data and chat history.

## 🚀 Features

- 🔐 Secure User Authentication using JWT
- 💬 Real-time AI Chatbot responses
- 🧠 Integration with Groq API
- 🗂️ MongoDB for storing user data & chat history
- 🌐 RESTful API architecture
- 🎨 Server-side rendering using Jinja2 Templates

## 🛠️ Tech Stack

- **Backend:** Python, FastAPI  
- **Database:** MongoDB  
- **Authentication:** JWT (JSON Web Tokens)  
- **Frontend:** Jinja2 Templates  
- **API Integration:** Groq API  

## ⚙️ Installation & Setup

### 1️⃣ Clone the repository
```bash
git clone https://github.com/your-username/your-repo-name.git
cd your-repo-name
2️⃣ Create virtual environment
python -m venv venv
venv\Scripts\activate
3️⃣ Install dependencies
pip install -r requirements.txt
4️⃣ Run the server
uvicorn chatbot:app --reload
