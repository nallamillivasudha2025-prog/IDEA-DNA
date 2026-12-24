
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
from datetime import datetime
import sqlite3
import requests
import os
import time


# --------------------------------
# FASTAPI APPLICATION
# --------------------------------

app = FastAPI(title="IDEA DNA AI Engine")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://nallamillivasudha2025-prog.github.io",
        "http://localhost:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------
# GEMINI CONFIGURATION
# --------------------------------

GEMINI_API_URL = (
    "https://generativelanguage.googleapis.com/v1beta/"
    "models/gemini-3.5-flash-lite:generateContent"
)

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")


# --------------------------------
# DATABASE CONFIGURATION
# --------------------------------

DATABASE_PATH = Path(__file__).parent / "idea_dna.db"


def get_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


# --------------------------------
# CREATE DATABASE AND TABLES
# --------------------------------

def create_database():

    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS inventions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            idea1 TEXT NOT NULL,
            idea2 TEXT NOT NULL,
            dna1 TEXT,
            dna2 TEXT,
            invention TEXT NOT NULL,
            generation INTEGER NOT NULL,
            created_at TEXT NOT NULL,
            evaluation TEXT
        )
    """)

    # Add evaluation column to older databases if needed

    columns = [
        row["name"]
        for row in connection.execute(
            "PRAGMA table_info(inventions)"
        ).fetchall()
    ]

    if "evaluation" not in columns:
        connection.execute(
            "ALTER TABLE inventions ADD COLUMN evaluation TEXT"
        )

    connection.commit()
    connection.close()


create_database()


# --------------------------------
# GEMINI AI CONNECTION WITH RETRIES
# --------------------------------

def ask_ai(prompt):

    if not GEMINI_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is missing. Configure GEMINI_API_KEY."
        )

    for attempt in range(3):

        try:

            response = requests.post(
                GEMINI_API_URL,

                headers={
                    "Content-Type": "application/json",
                    "x-goog-api-key": GEMINI_API_KEY
                },

                json={
                    "systemInstruction": {
                        "parts": [{
                            "text": (
                                "You are IDEA DNA, an expert creative "
                                "innovation, product design and invention "
                                "evaluation AI. Understand the real-world "
                                "meaning of products, apps, services and "
                                "technologies. Never confuse conceptual DNA "
                                "with biological DNA. Give practical, clear "
                                "and realistic answers."
                            )
                        }]
                    },

                    "contents": [{
                        "parts": [{
                            "text": prompt
                        }]
                    }],

                    "generationConfig": {
                        "temperature": 0.4
                    }
                },

                timeout=180
            )

            # Retry temporary server and rate-limit errors

            if response.status_code in (
                429, 500, 502, 503, 504
            ):

                print(
                    f"Gemini temporary error: "
                    f"{response.status_code}"
                )

                print(response.text)

                if attempt < 2:
                    wait_time = 2 ** attempt
                    print(f"Retrying in {wait_time} seconds...")
                    time.sleep(wait_time)
                    continue

            response.raise_for_status()

            data = response.json()

            return data["candidates"][0]["content"]["parts"][0]["text"]

        except requests.exceptions.HTTPError:

            print("Gemini API error:", response.text)

            raise HTTPException(
                status_code=502,
                detail="Gemini API request failed. Check your API key and API access."
            )

        except requests.exceptions.RequestException as error:

            print("Gemini connection error:", str(error))

            if attempt < 2:
                wait_time = 2 ** attempt
                print(f"Retrying connection in {wait_time} seconds...")
                time.sleep(wait_time)
                continue

            raise HTTPException(
                status_code=503,
                detail="Could not connect to Gemini. Please try again."
            )

        except (KeyError, IndexError, ValueError, TypeError):

            raise HTTPException(
                status_code=502,
                detail="Gemini returned an invalid response."
            )

    raise HTTPException(
        status_code=503,
        detail="Gemini is temporarily unavailable. Please try again."
    )


# --------------------------------
# HOME
# --------------------------------

@app.get("/")
def home():

    return {
        "message": "IDEA DNA AI Engine is running!"
    }


# --------------------------------
# EXTRACT CONCEPTUAL DNA
# --------------------------------

@app.post("/extract-dna")
def extract_dna(data: dict):

    idea = data.get("idea", "").strip()

    if not idea:
        raise HTTPException(
            status_code=400,
            detail="Please provide an idea."
        )

    prompt = f"""
You are the conceptual DNA extraction engine of IDEA DNA.

Analyze this existing product, service, application or technology:

IDEA: {idea}

IMPORTANT RULES:

1. Understand what this idea actually represents.
2. If it is a known product, understand its real purpose.
3. Do not invent a different meaning.
4. Do not interpret DNA biologically.
5. Do not combine it with another idea.
6. Extract the characteristics that make it unique.

Explain these six characteristics:

### 1. Core Purpose
What problem does it solve?

### 2. Main Functions
What are its important features?

### 3. Technology
What technologies make it work?

### 4. User Experience
How do people interact with it?

### 5. Unique Strengths
What makes it different?

### 6. Hidden Potential
What additional possibilities could be developed?

Give meaningful bullet points under each heading.
Focus on the actual identity of the idea.
"""

    result = ask_ai(prompt)

    return {
        "idea": idea,
        "dna": result
    }


# --------------------------------
# FUSE TWO IDEAS
# --------------------------------

@app.post("/analyze")
def analyze(data: dict):

    idea1 = data.get("idea1", "").strip()
    idea2 = data.get("idea2", "").strip()

    if not idea1 or not idea2:

        combined_idea = data.get("idea", "").strip()

        if " combined with " in combined_idea:

            parts = combined_idea.split(
                " combined with ", 1
            )

            idea1 = parts[0].strip()
            idea2 = parts[1].strip()

    if not idea1 or not idea2:

        raise HTTPException(
            status_code=400,
            detail="Please provide two ideas."
        )

    prompt = f"""
You are the IDEA DNA Creative Fusion Engine.

Create a NEW and ORIGINAL invention by intelligently
combining two existing ideas.

IDEA 1: {idea1}
IDEA 2: {idea2}

IMPORTANT INSTRUCTIONS:

1. Understand the purpose of both ideas.
2. Identify the most useful characteristics of each.
3. Combine their strengths meaningfully.
4. Do not simply describe the two products separately.
5. Do not create an unrelated invention.
6. Use important characteristics from BOTH ideas.
7. Create a practical and innovative product or service.
8. Give the invention a unique name.
9. Explain how the combined features work.
10. Do not interpret conceptual DNA biologically.

Use these sections:

### 1. New Invention Name
Give the invention a creative name.

### 2. Core Concept
Explain the invention in simple language.

### 3. How the Two Ideas Combine
Explain what comes from each original idea.

### 4. Main Features
Describe at least five useful features.

### 5. How It Works
Explain how a user would use it.

### 6. Technology Required
Mention the technologies needed.

### 7. Target Users
Explain who would benefit.

### 8. Unique Innovation
Explain why this invention is different.

### 9. Future Possibilities
Suggest how this invention could evolve.

Make the invention creative but realistic.
Use clear headings and detailed bullet points.
"""

    result = ask_ai(prompt)

    return {
        "idea1": idea1,
        "idea2": idea2,
        "analysis": result
    }


# --------------------------------
# EVOLVE INVENTION
# --------------------------------

@app.post("/evolve")
def evolve(data: dict):

    idea = data.get("idea", "").strip()
    generation = data.get("generation", 1)

    if not idea:

        raise HTTPException(
            status_code=400,
            detail="Please provide an invention to evolve."
        )

    if (
        not isinstance(generation, int)
        or isinstance(generation, bool)
        or generation < 1
    ):

        raise HTTPException(
            status_code=400,
            detail="Generation must be a positive integer."
        )

    prompt = f"""
You are the IDEA DNA Evolution Engine.

Evolve this invention into a more innovative and useful
next-generation product.

EXISTING INVENTION:
{idea}

CURRENT GENERATION:
{generation}

Rules:

1. Preserve the original purpose.
2. Add meaningful new capabilities.
3. Improve the user experience.
4. Introduce useful technology.
5. Avoid random or unrelated features.
6. Explain what changed from the previous generation.

Return these sections:

### New Invention Name

### Generation {generation + 1} Core Concept

### New Features

### Improvements

### Technology Upgrades

### What Makes This Generation Better

### Future Potential

Be creative but realistic.
"""

    result = ask_ai(prompt)

    return {
        "generation": generation + 1,
        "evolution": result
    }


# --------------------------------
# AI INVENTION EVALUATION
# --------------------------------

@app.post("/evaluate")
def evaluate_invention(data: dict):

    idea1 = data.get("idea1", "").strip()
    idea2 = data.get("idea2", "").strip()
    invention = data.get("invention", "").strip()

    generation = data.get("generation", 1)
    invention_id = data.get("invention_id")

    if not invention:

        raise HTTPException(
            status_code=400,
            detail="Please provide an invention to evaluate."
        )

    prompt = f"""
You are the IDEA DNA Invention Evaluation Engine.

Evaluate this invention carefully and realistically.

ORIGINAL IDEA 1: {idea1}
ORIGINAL IDEA 2: {idea2}
GENERATION: {generation}

INVENTION:
{invention}

Give a fair evaluation. Do not automatically give high scores.

Use scores from 0 to 100.

Return these sections:

### Innovation Score
Give a score out of 100 and explain it.

### Feasibility Score
Can this invention realistically be developed?
Give a score out of 100.

### Originality Score
How different is it from existing solutions?
Give a score out of 100.

### Market Potential Score
Could people or organizations benefit from it?
Give a score out of 100.

### Overall Score
Give an overall score out of 100.
Explain your assessment.

### Main Strengths
List at least three strengths.

### Weaknesses and Risks
List realistic limitations and risks.

### Improvement Suggestions
Give at least five practical improvements.

### Development Roadmap
Suggest three stages:

1. Prototype
2. Testing
3. Future development

Be objective. Scores are AI-generated estimates,
not verified market research or technical testing.
"""

    result = ask_ai(prompt)

    if invention_id is not None:

        if (
            not isinstance(invention_id, int)
            or isinstance(invention_id, bool)
        ):

            raise HTTPException(
                status_code=400,
                detail="Invalid invention ID."
            )

        connection = get_connection()

        try:

            cursor = connection.execute(
                """
                UPDATE inventions
                SET evaluation = ?
                WHERE id = ?
                """,
                (result, invention_id)
            )

            connection.commit()
            updated = cursor.rowcount

        finally:
            connection.close()

        if updated == 0:

            raise HTTPException(
                status_code=404,
                detail="Invention not found."
            )

    return {
        "evaluation": result
    }


# --------------------------------
# SAVE INVENTION
# --------------------------------

@app.post("/inventions")
def save_invention(data: dict):

    idea1 = data.get("idea1", "").strip()
    idea2 = data.get("idea2", "").strip()
    invention = data.get("invention", "").strip()

    dna1 = data.get("dna1", "")
    dna2 = data.get("dna2", "")

    generation = data.get("generation", 1)

    if not idea1 or not idea2 or not invention:

        raise HTTPException(
            status_code=400,
            detail="Idea names and invention details are required."
        )

    if (
        not isinstance(generation, int)
        or isinstance(generation, bool)
        or generation < 1
    ):

        raise HTTPException(
            status_code=400,
            detail="Generation must be a positive integer."
        )

    connection = get_connection()

    try:

        cursor = connection.execute(
            """
            INSERT INTO inventions
            (
                idea1,
                idea2,
                dna1,
                dna2,
                invention,
                generation,
                created_at,
                evaluation
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
            """,

            (
                idea1,
                idea2,
                dna1,
                dna2,
                invention,
                generation,
                datetime.now().isoformat(timespec="seconds")
            )
        )

        connection.commit()
        invention_id = cursor.lastrowid

    finally:
        connection.close()

    return {
        "message": "Invention saved successfully!",
        "id": invention_id
    }


# --------------------------------
# GET ALL SAVED INVENTIONS
# --------------------------------

@app.get("/inventions")
def get_inventions():

    connection = get_connection()

    try:

        rows = connection.execute(
            """
            SELECT * FROM inventions
            ORDER BY id DESC
            """
        ).fetchall()

        return {
            "inventions": [
                dict(row) for row in rows
            ]
        }

    finally:
        connection.close()


# --------------------------------
# DELETE INVENTION
# --------------------------------

@app.delete("/inventions/{invention_id}")
def delete_invention(invention_id: int):

    connection = get_connection()

    try:

        cursor = connection.execute(
            "DELETE FROM inventions WHERE id = ?",
            (invention_id,)
        )

        connection.commit()
        deleted = cursor.rowcount

    finally:
        connection.close()

    if deleted == 0:

        raise HTTPException(
            status_code=404,
            detail="Invention not found."
        )

    return {
        "message": "Invention deleted successfully!"
    }
   