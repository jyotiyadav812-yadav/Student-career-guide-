# Student Career Guide

Simple, mobile-friendly career guidance website for Indian school and college students (Hinglish).

## Features
- Search career goals in natural language (e.g. "mujhe IPS banna hai", "doctor kaise bane")
- Class filter (10th / 12th / Graduation) to see next steps
- Career pages with eligibility, exam stages, age/attempt info, physical criteria (if any), roadmap, tips, daily plan, motivation, and official link
- Download/Print roadmap button
- Clear "not found" message (no guessed info)
- All career data in one editable file: `src/data/careers.json`

## Tech
- React + Vite
- Tailwind CSS
- Frontend only (no backend/login/database)

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run preview
```

## Update career data
Edit `src/data/careers.json`.  
If any fact is uncertain, keep it as: `Please check the official notification`.
