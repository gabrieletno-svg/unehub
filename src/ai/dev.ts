import { config } from 'dotenv';
config();

import '@/ai/flows/summarize-transcript-flow';
import '@/ai/flows/transcribe-and-organize-note-flow';
import '@/ai/flows/chat-flow';
