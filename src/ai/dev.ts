import { config } from 'dotenv';
config();

import '@/ai/flows/summarize-transcript-audio-flow';
import '@/ai/flows/transcribe-and-organize-note-flow';
import '@/ai/flows/chat-flow';
