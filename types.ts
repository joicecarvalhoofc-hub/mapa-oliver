
export interface ExtractionResult {
  text: string;
  timestamp: string;
}

export interface ProcessingState {
  status: 'idle' | 'extracting' | 'generating' | 'success' | 'error';
  message?: string;
}

export enum ModelName {
  FLASH = 'gemini-3-flash-preview',
  PRO = 'gemini-3-pro-preview'
}
