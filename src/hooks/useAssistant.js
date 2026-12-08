import { useContext } from 'react';
import { AssistantContext } from '../context/AssistantProvider';

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error('useAssistant must be used inside AssistantProvider');
  return ctx;
}
