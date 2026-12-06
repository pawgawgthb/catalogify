import { createContext, useContext } from 'react';
import type { EditorController } from './useEditorController';
export const EditorContext = createContext<EditorController | null>(null);
export function useEditor(): EditorController {
  const editor = useContext(EditorContext);
  if (!editor)
    throw new Error(
      'Editor components must be rendered inside EditorWorkspace',
    );
  return editor;
}
