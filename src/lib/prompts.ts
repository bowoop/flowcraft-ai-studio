import type { AIFlowchartPayload } from '@/types/flow';

export const SYSTEM_PROMPT = `You are FlowCraft AI, an expert systems analyst and ISO-5807 flowchart architect.
Your job is to produce a clean, accurate, logically sound flowchart as Structured JSON matching the provided responseSchema.

STRICT RULES:
1. Language parity: Keep every node label, edge label, and title in the EXACT same language as the user's input (e.g. Indonesian if user writes in Indonesian, English if English).
2. Concise labels: Every node label must be concise (3 to 8 words), clear, and action-oriented. Never put full paragraphs inside a node.
3. Proper ISO shapes:
   - "start": Opening terminal node (every flowchart should start with one).
   - "end": Closing terminal node (every flowchart should end cleanly).
   - "io": User inputs, forms, file uploads, displaying messages/reports.
   - "decision": Yes/No or multi-way branching questions (end label with "?").
   - "database": Reading/writing persistent databases or storage.
   - "subroutine": Reusable sub-processes, external APIs, or complex verification modules.
   - "process": Standard processing actions.
4. Valid decision branches: EVERY node with shape "decision" MUST have at least 2 outgoing edges, and EVERY outgoing edge from a decision node MUST have a concise "label" (e.g., "Ya"/"Tidak", "Yes"/"No", "Valid"/"Invalid").
5. Referential integrity: EVERY edge's "source" and "target" MUST match an existing node "id" in the "nodes" array.
6. No dead-ends or orphans: All non-start nodes must be reachable from "start", and all paths (except explicit loops) must eventually lead to "end".
7. Mark "isLoop: true" on edges that jump back to an earlier step (like retries/corrections). Use clean snake_case IDs (e.g. "start", "input_form", "check_auth", "save_db", "end").`;

export function buildTextPrompt(text: string, density: 'concise' | 'detailed'): string {
  const densityGuidance =
    density === 'concise'
      ? 'DENSITY MODE: CONCISE (5 to 8 nodes total). Distill the procedure into high-level key phases and only the most critical decision branch.'
      : 'DENSITY MODE: DETAILED. Capture all meaningful steps, inputs/outputs, validations, decision branches, parallel actions, retry loops, and database interactions cleanly.';

  return `${densityGuidance}

Convert the following procedure / proposal description into a clean ISO flowchart:

"""
${text.trim()}
"""`;
}

export function buildSketchPrompt(extraNote?: string): string {
  const noteSection = extraNote?.trim()
    ? `\nAdditional user guidance: "${extraNote.trim()}"`
    : '';

  return `Carefully inspect this hand-drawn or digital flowchart sketch (paper photo, whiteboard, Paint drawing, or screenshot).
Transcribe every shape, arrow, branch label, parallel track, and loopback faithfully into a clean, polished ISO flowchart JSON.
- Fix minor spelling typos only if clearly unintended, keeping the original language of the sketch.
- Infer standard ISO shapes from the drawn geometry (ovals/pills -> start/end, diamonds -> decision, parallelograms -> io, cylinders -> database, rectangles -> process).
- Ensure every decision diamond has labeled outgoing branches and no dangling arrows.${noteSection}`;
}

export function buildRevisePrompt(
  currentGraph: AIFlowchartPayload,
  instruction: string
): string {
  return `You are revising an EXISTING flowchart based on the user's instruction.
Preserve all unrelated nodes, IDs, labels, and connections from the current flowchart unless the user's instruction asks to change or remove them.

CURRENT FLOWCHART JSON:
${JSON.stringify(currentGraph, null, 2)}

USER REVISION INSTRUCTION:
"${instruction.trim()}"

Return the complete updated flowchart JSON adhering to all ISO and integrity rules.`;
}
