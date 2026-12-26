# Meridian voice agent (demo, fictional bank)

## Architecture
```mermaid
flowchart LR
  B[Browser: mic, speaker, transcript] <-- WebSocket: PCM audio + events --> R[Gemini Live API: gemini-3.8-live]
  B -- 1. request session --> S[Node server]
  S -- 2. mint single-use token locking prompt + tools --> R
  B -- tool calls --> S
  S --> K[Cards, FAQ, eligibility rules]
  S --> L[leads.jsonl]
```

| Job | Model / method |
|---|---|
| Listening, reasoning, speaking, turn taking | gemini-3.8-live (speech to speech) |
| On-screen transcript of the caller | Live API built-in transcription |
| Eligibility and lead validation | Plain code |
| FAQ retrieval | Keyword match over 12 entries |

## Run
    GEMINI_API_KEY=... npm start      # open http://localhost:3000

## Deploy (Render)
1. Push this folder to a GitHub repo.
2. In Render: New > Blueprint > pick the repo > enter GEMINI_API_KEY.
3. Open the https URL (the mic needs https).
Get a free key at https://aistudio.google.com. Do not link billing. All visitors share the project's free quota.

Leads: `curl -H "x-admin-key: $ADMIN_KEY" https://YOUR-APP/api/leads`

## Test script
1. "I order food online a lot, I earn 40,000, I'm 27." 2. "The fee is too high." 3. "What happens if I pay only the minimum?"
4. "I already have a card." 5. "Call me tomorrow evening." 6. Interrupt her mid-sentence.

## Limits of this demo
Rate limits are in memory, the 5-minute cap is browser-side, and free-host disks lose leads on restart.
A real deployment needs a database, server-side session control, call logging and compliance review.
