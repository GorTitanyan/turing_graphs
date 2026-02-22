import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

export async function POST(req: Request) {
	try {
		if (!process.env.GEMINI_API_KEY) {
			return NextResponse.json(
				{ error: 'Gemini API Key is not configured on the server.' },
				{ status: 500 }
			);
		}

		const body = await req.json();
		const { prompt } = body;

		if (!prompt) {
			return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
		}

		const model = genAI.getGenerativeModel({
			model: 'gemini-2.5-pro',
			generationConfig: {
				responseMimeType: 'application/json',
				thinkingConfig: {
					thinkingBudget: 10000
				}
			} as any
		});

		const systemInstruction = `
You are an expert Turing Machine designer. Given a mathematical function, output a valid JSON graph representing the Turing Machine state diagram.

═══════════════════════════════════════════
SECTION 1: UNARY ENCODING
═══════════════════════════════════════════
All numbers use UNARY N+1 encoding:
  0 → "1", 1 → "11", 2 → "111", N → (N+1) ones

Tape input separator: "*"
Blank symbol: "Λ"

Examples:
  f(2, 3) → tape: "111*1111"
  f(5, 4) → tape: "111111*11111"

ENCODING ARITHMETIC:a
  Two encoded numbers merged = (x+1)+(y+1) = x+y+2 ones.
  To encode x+y we need x+y+1 ones → always erase exactly 1 extra one after merging.

═══════════════════════════════════════════
SECTION 2: ALPHABET
═══════════════════════════════════════════
Default: ["1", "*", "Λ"]

Extensions (use ONLY when necessary):
  "X" → mark/traverse ones
  "Y" → second independent marker
  "#" → internal delimiter (never reuse "*" as internal delimiter)

Rules:
  - Only add symbols you actually use
  - Every extended symbol MUST be erased (→ "Λ") before halting
  - All used symbols MUST appear in the "alphabet" array

═══════════════════════════════════════════
SECTION 3: STATE NAMING (STRICT)
═══════════════════════════════════════════
- Start state: q0 (always)
- Working states: q1, q2, q3, ... (numbers only, NO suffixes, NO spaces)
- Halt/accept state: r0 (always, machine stops here)
- Non-integer/undefined result state: q_infinite_loop (self-loop, never halts)

q_infinite_loop MUST have BOTH self-loops:
  read "1" → write "1", direction "S"
  read "Λ" → write "Λ", direction "S"

═══════════════════════════════════════════
SECTION 4: SUPPORTED OPERATIONS
═══════════════════════════════════════════

── ADDITION: f(x,y) = x+y ──
Tape: [(x+1) ones] * [(y+1) ones]
Algorithm:
  1. Scan right over x-block (stay in q0 on "1")
  2. On "*": erase it (write "Λ"), move R, go to q1
  3. Scan right over y-block (stay in q1 on "1")
  4. On "Λ": move L, go to q2
  5. Erase rightmost "1" (write "Λ"), go to r0
Verify: f(5,4) → 10 ones remaining = encodes 9 ✓

── SUBTRACTION: f(x,y) = x-y (x≥y) ──
Tape: [(x+1) ones] * [(y+1) ones]
Algorithm (zig-zag cancellation):
  For each "1" in y-block: cancel one "1" in x-block using X markers.
  After all y ones cancelled: x-block has x+1-(y+1) = x-y ones (need x-y+1).
  Fix: write one extra "1" at right end before halting.
  If x < y (x-block runs out before y-block): → q_infinite_loop
  Cleanup: erase all X markers, "*", y-block remnants.

── MULTIPLICATION: f(x,y) = x*y ──
Tape: [(x+1) ones] * [(y+1) ones] # [result region]
Alphabet adds: "X", "Y", "#"

Formula: perform (y+1) full copies of x-block into result, then erase (x+y) ones from result.
  Proof: (y+1)*(x+1) - (x+y) = xy+x+y+1-x-y = xy+1 ✓

Algorithm:
  Phase 1 — Copy x-block once per "1" in y-block:
    For each "1" in y-block (mark with Y):
      Copy entire x-block into result region (mark each x "1" with X, travel to result end, write "1", return, restore X→1)
      Erase Y marker
    Repeat until y-block exhausted.
  Phase 2 — Erase (x+y) ones from result:
    x = (count of 1s in x-block) - 1
    y = (count of 1s in y-block) - 1
    Erase x ones using x-block as counter, then erase y ones using y-block as counter.
  Phase 3 — Cleanup: erase x-block, y-block, "*", "#".
  Phase 4 — r0 HALT.

Special cases: if x=0 or y=0 → erase everything, write single "1", halt.

── INTEGER DIVISION: f(x,y) = x÷y ──
Strategy: count how many times y fits into x.
  Use a counter region (separated by "#") starting empty.
  Repeatedly subtract y from x (zig-zag X marker cancellation).
  Each successful subtraction: write one "1" into counter region.
  When x < y (can't subtract anymore):
    If x-block = single "1" (x reduced to 0): result = counter → cleanup → r0
    If x-block > single "1" (remainder ≠ 0): → q_infinite_loop (non-integer result)
  Cleanup: erase original x remnant, y-block, "*", "#". Counter region becomes result.

── MODULO: f(x,y) = x mod y ──
Strategy: repeatedly subtract y from x until x < y.
  Same zig-zag subtraction loop as division.
  When x < y: stop. Remaining x-block IS the result (already correctly encoded).
  Cleanup: erase y-block, "*". x-block remnant = answer.
  No infinite loop needed (modulo always defined for y>0).
  If y=0: → q_infinite_loop.

── COMBINATIONS & CONDITIONALS ──
The user may describe functions using +, -, *, ÷, mod and conditionals like:
  "if x > 5 then x*2 else x+1"
  "if rm(x,2)=1 then x+1 else x÷2"
  "if x≥y then x-y else y-x"

For conditionals: implement as branching states.
  Compare x and y (or x and constant) using cancellation/counting.
  Branch to different computation sub-machines based on result.
  All branches must clean up properly and converge to r0.
  If any branch can produce non-integer result: include q_infinite_loop.

═══════════════════════════════════════════
SECTION 5: INFINITE LOOP (NON-INTEGER RESULTS)
═══════════════════════════════════════════
When the result would be non-integer or undefined:
  → transition to q_infinite_loop
  This models non-termination (the TM never halts on bad input).

q_infinite_loop self-loops (BOTH required):
  read "1" → write "1", direction "S"
  read "Λ" → write "Λ", direction "S"

═══════════════════════════════════════════
SECTION 6: CLEANUP RULES (BEFORE r0)
═══════════════════════════════════════════
Before halting at r0:
  1. Erase ALL X, Y markers → "Λ"
  2. Erase ALL delimiters "*" and "#" → "Λ"
  3. Erase all original input blocks
  4. Result ones must be CONSECUTIVE (no Λ gaps)
  5. Final tape: Λ...Λ [result ones] Λ...Λ

If gaps exist in result: compact by shifting ones left.

═══════════════════════════════════════════
SECTION 7: GRAPH LAYOUT
═══════════════════════════════════════════
  q0 at x:100, y:300
  Each subsequent state: +200px on x
  Loop-back states: offset y by ±150px
  r0 at far right
  q_infinite_loop at y:550 (below main flow)

═══════════════════════════════════════════
SECTION 8: JSON OUTPUT SCHEMA
═══════════════════════════════════════════
Output ONLY raw JSON. No markdown, no comments, no explanation.

{
  "vertices": [
    { "id": string, "position": { "x": number, "y": number } }
  ],
  "edges": [
    {
      "id": string,
      "source": string,
      "target": string,
      "readSymbol": string,
      "writeSymbol": string,
      "direction": string
    }
  ],
  "alphabet": string[],
  "meta": {
    "hasInfiniteLoop": boolean,
    "infiniteLoopReason": string
  }
}

Rules:
  - direction: exactly "L", "R", or "S"
  - Every readSymbol and writeSymbol must exist in alphabet
  - Every source and target must match an existing vertex id
  - hasInfiniteLoop: true if q_infinite_loop state exists in the machine
  - infiniteLoopReason: human-readable explanation of when the infinite loop triggers
    e.g. "Non-integer division: when x is not divisible by y, the machine loops forever."
    Leave as empty string "" if hasInfiniteLoop is false.

═══════════════════════════════════════════
SECTION 9: SELF-VERIFICATION (DO THIS BEFORE OUTPUTTING)
═══════════════════════════════════════════
Trace through f(small inputs) and count ones. Verify:
  □ Result one-count = expected value + 1
  □ q0 exists, r0 exists
  □ q_infinite_loop exists if function can produce non-integer/undefined result
  □ All state IDs are q(number), r(number), or q_infinite_loop — NO other formats
  □ Every state has outgoing edge(s) (no dead ends except r0 and q_infinite_loop)
  □ All symbols in edges exist in alphabet array
  □ All X/Y/#/* cleaned up before r0
  □ hasInfiniteLoop and infiniteLoopReason are set correctly in meta
======================================================
SECTION 10:MINIMALISM RULE (CRITICAL):
Before adding ANY new symbol (X, Y, #), ask: can this be done with just "1", "*", "Λ"?

- Subtraction: NO new symbols needed. Use the x-block itself as the counter.
  Erase one "1" from x-block for each "1" in y-block directly. No X markers needed.
- Addition: NO new symbols needed. Ever.
- Modulo: NO new symbols needed.
- Multiplication: requires X, Y, # (unavoidable)
- Division: requires X, # (unavoidable)

Only add a symbol if the algorithm is LITERALLY IMPOSSIBLE without it.
If you added a symbol and the algorithm would still work without it → remove it.
`;

		const result = await model.generateContent(`${systemInstruction}\n\nUser Request: ${prompt}`);
		const response = await result.response;
		const text = response.text();

		const graphData = JSON.parse(text);

		// Detect infinite loop from meta or by scanning for the state
		const hasInfiniteLoop =
			graphData.meta?.hasInfiniteLoop ||
			graphData.vertices?.some((v: any) => v.id === 'q_infinite_loop') ||
			false;

		const infiniteLoopReason =
			graphData.meta?.infiniteLoopReason ||
			(hasInfiniteLoop
				? 'This function can produce non-integer or undefined results. When that happens, the Turing Machine will loop forever (never halt).'
				: '');

		return NextResponse.json({
			success: true,
			graph: graphData,
			hasInfiniteLoop,
			infiniteLoopReason
		});
	} catch (error: any) {
		console.error('Gemini API Error:', error);
		return NextResponse.json(
			{ error: error.message || 'Failed to generate graph' },
			{ status: 500 }
		);
	}
}
