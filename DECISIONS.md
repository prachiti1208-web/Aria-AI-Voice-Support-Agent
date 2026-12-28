
# Technical Decisions – Aria AI Voice Support Agent

## 1. Project Architecture
- Frontend: React with Vite.
- Backend: Python with FastAPI.
- Database: SQLite with SQLAlchemy ORM.
- Frontend and backend communicate through REST APIs.

## 2. Voice Technology
- Browser Web Speech API is used for speech recognition.
- Browser SpeechSynthesis API is used for text-to-speech.
- This avoids paid third-party voice API dependencies.
- Chrome is the primary target browser.

## 3. Order Management
- Order details are retrieved using the order ID and registered phone number's last four digits.
- Order cancellation is permitted only when the order status is Processing.
- Explicit customer confirmation is required before cancellation.
- Cancellation eligibility is also enforced by the backend.

## 4. Human Handoff
- Human handoff requests are recorded through the backend.
- The request includes customer details, reason and conversation summary.
- This creates a support request; it does not establish a live phone connection.

## 5. Call History and Dashboard
- Call transcripts, timestamps, tools used and summaries are stored in SQLite.
- The dashboard uses saved call records to display support activity and performance information.

## 6. Configuration and Settings
- Voice preferences and assistant settings are stored in browser local storage.
- Settings include speech speed, tone, voice, language and response length.

## 7. Cost and Technology Choices
- Free and open-source technologies were preferred.
- No paid telephony service is required.
- SQLite was selected for lightweight local data storage and straightforward setup.

## 8. Limitations
- Speech recognition availability depends on browser support and internet connectivity.
- Available speech synthesis voices depend on the user's device and browser.
- Human handoff records a request but does not connect the customer to a live agent.
