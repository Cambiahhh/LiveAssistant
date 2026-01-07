import { useState, useEffect, useRef, useCallback } from 'react';

// Extend window definition for Web Speech API
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface UseSpeechRecognitionProps {
  onResult: (text: string) => void;
  isListening: boolean;
}

export const useSpeechRecognition = ({ onResult, isListening }: UseSpeechRecognitionProps) => {
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError('Browser does not support Speech Recognition.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false; // We only want final results to send to Gemini
    recognition.lang = 'zh-CN'; // Set to Chinese for Douyin simulation

    recognition.onresult = (event: any) => {
      const lastResultIndex = event.results.length - 1;
      const transcript = event.results[lastResultIndex][0].transcript;
      if (transcript && transcript.trim()) {
        onResult(transcript);
      }
    };

    recognition.onerror = (event: any) => {
      // 'no-speech' happens when the user is silent; 'aborted' happens on manual stop.
      // We ignore these to prevent errors and allow the onend restart logic to work smoothly.
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }

      console.error('Speech recognition error', event.error);
      if (event.error === 'not-allowed') {
        setError('Microphone permission denied.');
      }
    };

    // Auto-restart if it stops but we still want it to listen (unless manually stopped)
    recognition.onend = () => {
       if (isListening && recognitionRef.current) {
         try {
           recognition.start();
         } catch (e) {
           // ignore if already started
         }
       }
    };

    recognitionRef.current = recognition;

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, [isListening, onResult]); // Dependencies needed

  useEffect(() => {
    if (!recognitionRef.current) return;

    if (isListening) {
      try {
        recognitionRef.current.start();
      } catch (e) {
        // Sometimes start is called when already started
      }
    } else {
      recognitionRef.current.stop();
    }
  }, [isListening]);

  return { error };
};