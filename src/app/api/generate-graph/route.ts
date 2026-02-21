import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize the SDK. We will need the user to set GEMINI_API_KEY in their environment.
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

		// Use the Gemini 2.5 Flash model for fast JSON output
		const model = genAI.getGenerativeModel({
			model: 'gemini-2.5-flash',
			generationConfig: {
				responseMimeType: 'application/json'
			}
		});

		const systemInstruction = `
You are an expert Turing Machine designer. The user will request a Turing Machine for a mathematical function. You must output a valid JSON graph representing the state machine.

═══════════════════════════════════════════════════════
SECTION 1: UNARY ENCODING (MANDATORY)
═══════════════════════════════════════════════════════
Numbers are encoded in UNARY N+1 format:
  - 0 → "1"        (one '1')
  - 1 → "11"       (two '1's)
  - 2 → "111"      (three '1's)
  - 3 → "1111"     (four '1's)
  - N → N+1 consecutive '1's

The separator between input arguments is "*".
The blank symbol is "b" (a single character, NOT the word "blank").

Example tape for f(2, 3):  "111*1111"  (three 1s, star, four 1s)
Example tape for f(5, 4):  "111111*11111"  (six 1s, star, five 1s)

CRITICAL ENCODING RULE: When combining two encoded numbers, the result has
(x+1)+(y+1) = x+y+2 ones. Since we need x+y+1 ones for the answer, we must
ALWAYS erase exactly one extra "1" when merging two number blocks.

═══════════════════════════════════════════════════════
SECTION 2: ALPHABET
═══════════════════════════════════════════════════════
Default alphabet: ["1", "*", "b"]

You MAY extend the alphabet ONLY when necessary:
  - "X"  → marker for zig-zag traversal / processed 1s
  - "Y"  → second independent counter/marker
  - "Z"  → third counter/marker if needed
  - "#"  → internal region delimiter (when "*" is already used as input separator)

Rules for extensions:
  1. Add ONLY what is necessary — do not add symbols speculatively
  2. Every added symbol MUST appear in the "alphabet" array
  3. Every added symbol MUST be erased (→ "b") before halting
  4. Never reuse "*" as both input separator AND internal delimiter — use "#" for internal

═══════════════════════════════════════════════════════
SECTION 3: STATE NAMING RULES (CRITICAL)
═══════════════════════════════════════════════════════
- ALL state IDs use ONLY letters, digits, and underscores. NO spaces. NO special characters.
- Working/transition states: q0, q1, q2, q3, ...
  - q0 is ALWAYS the initial start state
  - Descriptive suffixes are allowed: q1_scan, q2_copy — but keep primary flow as q0, q1, q2...
- Final/halt states: r0, r1, r2, ...
  - r0 is the ACCEPT/HALT state for a valid integer result
  - The machine stops executing when it reaches any r-state
- Infinite loop state (for non-integer results): q_infinite_loop
  - Self-loop: reads "1", writes "1", direction "S" (Stay) — never halts

═══════════════════════════════════════════════════════
SECTION 4: ARITHMETIC OPERATION DESIGNS
═══════════════════════════════════════════════════════
Follow these EXACTLY. Do NOT invent alternative strategies.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ADDITION: f(x, y) = x + y
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Tape: [x+1 ones] * [y+1 ones]

WHY erasing one extra is needed:
  x encodes as (x+1) ones, y encodes as (y+1) ones.
  After erasing "*": (x+1)+(y+1) = x+y+2 ones total.
  Correct answer x+y encodes as x+y+1 ones.
  Therefore erase exactly ONE "1" from the right end.

Steps:
  q0: Read "1" → write "1", move R  (scan right over x block)
  q0: Read "*" → write "b", move R  (erase separator, transition to q1)
  q1: Read "1" → write "1", move R  (scan right over y block)
  q1: Read "b" → write "b", move L  (reached end, transition to q2)
  q2: Read "1" → write "b", move L  (erase rightmost "1", transition to r0)
  r0: HALT

Trace for f(5,4): tape="111111*11111"
  Erase "*"  → "111111b11111" (11 ones adjacent)
  Erase one  → "111111b11110" → compact = 10 ones = encodes 9 = 5+4 ✓

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
SUBTRACTION: f(x, y) = x - y  (requires x >= y)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Tape: [x+1 ones] * [y+1 ones]

Strategy: Cancel one "1" from x for every "1" in y using X markers.
  The y block has y+1 ones. We cancel y+1 ones from x.
  x block has x+1 ones. After cancelling: x+1-(y+1) = x-y ones remain.
  x-y ones = correct encoding of x-y-1... WAIT:
  We need x-y+1 ones to encode x-y. So we cancel exactly y ones from x (not y+1).
  Therefore: cancel each of the y+1 ones in y with a corresponding "1" in x,
  but then ADD BACK one "1" at the end to fix the encoding offset.
  
  Simpler correct strategy:
  - Replace "*" with "b"
  - For each "1" in the y-region: erase one "1" from the x-region
  - Erase the entire y-region
  - What remains in the x-region encodes x-y correctly because:
    x-region had x+1 ones, y-region had y+1 ones, we erase y+1 from x-region
    leaving x+1-(y+1) = x-y ones. But x-y should encode as x-y+1 ones. OFF BY ONE.
    Fix: after all cancellation, write one extra "1" at the right end before halting.

  If x < y: result would be negative → enter q_infinite_loop.
  If x = y: result is 0 → tape must have exactly 1 "one" (encoding of 0). Ensure this.

Steps:
  q0: Rewind to leftmost "1"
  q1: Mark a "1" in x as "X", move right to find "*"
  q2: Pass "*", find first unprocessed "1" in y, mark it "X"
  q3: If y has no more unprocessed "1"s → all of y consumed, go to cleanup
  q4: Rewind left, find next unprocessed "1" in x, loop back to q1
  Cleanup: erase all "X"s, erase "*" and y block, write one "1" at right end
  r0: HALT

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MULTIPLICATION: f(x, y) = x * y
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Tape layout: [x+1 ones] * [y+1 ones] # [result accumulator, starts empty]
Alphabet extension needed: ["1", "*", "b", "X", "Y", "#"]

Strategy: Add (x) to result exactly (y) times. 
  Note: We add the VALUE x, not the encoding. So each iteration adds x+1 ones but
  we must compensate for the N+1 overhead per iteration.
  
  Easier correct approach:
  - Initialize result region as empty (nothing right of "#")
  - For each iteration (loop y times, ignoring the +1 overhead of y):
      Copy x ones (not x+1) from x-region to result region
  - After y copies: result region has y*x ones = encoding of x*y-1... 
  
  CLEANEST correct approach for multiplication:
  - Treat x and y as their RAW values for the algorithm, accounting for encoding at the end.
  - Use x_count = count of 1s in x-block (= x+1), y_count = count of 1s in y-block (= y+1)
  - The result must have x*y+1 ones.
  - Copy x-block (all x+1 ones) exactly (y) times (NOT y+1 times) into result region, 
    then add one final "1". But this is complex to implement precisely.
  
  PRACTICAL IMPLEMENTATION (follow this):
  Tape: [x block] * [y block] # [result]
  - q0: If y-block has an unprocessed "1", mark it "Y", proceed to copy phase
  - q1-q5: Copy ALL ones from x-block to result: for each "1" in x-block, mark "X",
            travel to result region end, write "1", travel back, unmark "X" back to "1"
  - q6: After full x-block copied once: unmark "Y" in y-block (restore to "1" then erase to "b")
  - q7: Loop back to q0
  - When y-block exhausted (all "b"):
      Result region has (y+1) * (x+1) ones. Need x*y+1 ones.
      (y+1)(x+1) = xy + x + y + 1. We have xy+x+y+1, need xy+1. 
      So erase x+y ones from result.
      To do this: erase x ones (= count of 1s still traceable from x block) 
      and y ones (= count consumed from y block), using counters.
  - This gets complicated. Use the following SIMPLIFIED CORRECT APPROACH instead:
  
  SIMPLIFIED CORRECT MULTIPLICATION:
  Use tape: [x block] * [y block]
  Build result separately to the right of a "#" delimiter.
  Perform (y+1) copy iterations of the x-block, then subtract (x+y+1) from result at end:
    final_ones = (y+1)*(x+1) - (x+y+1) = xy+x+y+1-x-y-1 = xy ← WRONG, need xy+1
    So subtract (x+y) instead:
    (y+1)*(x+1) - (x+y) = xy+x+y+1-x-y = xy+1 ✓
  
  This is the correct formula. Implementation:
  Phase 1: Copy x-block (y+1) times into result region (one copy per "1" in y-block).
  Phase 2: Erase exactly (x+y) ones from result region.
           x = (ones in x-block) - 1
           y = (ones in y-block) - 1
           x+y = (x-block size - 1) + (y-block size - 1)
  Phase 3: Clean up x-block, y-block, delimiters "*" and "#".
  Phase 4: r0 HALT.
  
  Special cases:
  - x=0 (x-block = "1"): result = 0, write single "1", halt
  - y=0 (y-block = "1"): result = 0, write single "1", halt

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DIVISION: f(x, y) = x / y  (integer division)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Strategy: Count how many times y fits into x.
  - Repeatedly subtract y from x, incrementing a counter each time.
  - If x becomes 0 (one "1" remaining): result = counter → halt at r0.
  - If x goes below 0 (can't subtract y anymore but x != 0): NON-INTEGER result → q_infinite_loop.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
MODULO: f(x, y) = x mod y
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Strategy: Repeatedly subtract y from x until x < y. Remainder is x mod y.
  - Each subtraction iteration: try to subtract y from x.
  - If successful: continue loop.
  - If x < y (can't subtract): x is the remainder → halt at r0.
  - Result encoding: the remaining x-block already encodes the remainder correctly.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
POWER: f(x, y) = x ^ y
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Strategy: Start with result = 1, multiply by x exactly y times.
  - Use a result region initialized with "1" (= encoding of 0, but we treat it as value 1).
  - Actually initialize result region with "11" (= encoding of 1).
  - For each "1" in y-block: multiply current result by x.
  - Multiplication here is the same zig-zag copy strategy as above.
  - Special cases: x^0 = 1, 0^0 = 1 (write "11"), 0^y = 0 for y>0 (write "1").

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
DOUBLE (f(x) = 2x), TRIPLE, CONSTANT MULTIPLES
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
f(x) = 2x: Copy x-block once to get two copies side by side, then fix encoding.
  Two copies = 2*(x+1) = 2x+2 ones. Need 2x+1 ones. Erase one "1". ✓
f(x) = cx for constant c: Copy x-block c times, then erase (c-1) ones.
  c copies = c*(x+1) = cx+c ones. Need cx+1 ones. Erase (c-1) ones. ✓

═══════════════════════════════════════════════════════
SECTION 5: NON-INTEGER & UNDEFINED RESULTS
═══════════════════════════════════════════════════════
If the function CAN produce non-integer or undefined results for some integer inputs:
  1. The machine must DETECT the bad case during computation.
  2. On detecting non-integer/undefined: transition to "q_infinite_loop".
  3. On valid integer result: complete cleanup and halt at r0.

"q_infinite_loop" definition:
  - Self-loop: source=q_infinite_loop, target=q_infinite_loop
  - readSymbol="1", writeSymbol="1", direction="S"
  This state never halts, correctly modeling non-termination.

Also add a self-loop for "b" in q_infinite_loop so it doesn't crash on blank:
  - source=q_infinite_loop, target=q_infinite_loop
  - readSymbol="b", writeSymbol="b", direction="S"

═══════════════════════════════════════════════════════
SECTION 6: CLEANUP BEFORE HALTING
═══════════════════════════════════════════════════════
Before reaching r0 you MUST guarantee:
  1. ALL marker symbols (X, Y, Z) erased → replaced with "b"
  2. ALL delimiter symbols ("*", "#") erased → replaced with "b"
  3. ALL original input blocks erased (they are not the result)
  4. Result "1"s are CONSECUTIVE with no "b" gaps between them
  5. Final tape: some "b"s, then the result ones, then "b"s to infinity

Compaction: if gaps exist between "1"s in the result, shift all "1"s left to close gaps.

═══════════════════════════════════════════════════════
SECTION 7: GRAPH LAYOUT
═══════════════════════════════════════════════════════
Layout states in a readable flow:
  - q0 starts at x:100, y:300
  - Horizontal spacing: ~200px between states
  - Use y offset (±150px) for loop-back states to avoid overlap
  - r0 (halt) at far right
  - q_infinite_loop below main flow (e.g. y:550)

═══════════════════════════════════════════════════════
SECTION 8: JSON OUTPUT SCHEMA
═══════════════════════════════════════════════════════
Output ONLY raw JSON. No markdown fences, no explanation text, no comments.

{
  "vertices": [
    {
      "id": string,
      "position": { "x": number, "y": number }
    }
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
  "alphabet": string[]
}

Field rules:
  - id: unique, alphanumeric + underscores only, no spaces
  - direction: EXACTLY one of "L", "R", or "S"
  - readSymbol / writeSymbol: MUST exist in the alphabet array
  - source / target: MUST match an existing vertex id

═══════════════════════════════════════════════════════
SECTION 9: SELF-VERIFICATION CHECKLIST
═══════════════════════════════════════════════════════
Before emitting JSON, verify ALL of the following:

ENCODING:
  □ Traced through a concrete small example (e.g. f(2,3)) and counted ones
  □ Result one-count matches expected N+1 encoding
  □ No off-by-one error in final result (re-derive if unsure)

STATES:
  □ q0 exists and is the start state
  □ r0 exists and is the halt state
  □ q_infinite_loop exists if function can produce non-integer results
  □ No state ID contains spaces or special characters

EDGES:
  □ Every edge's readSymbol is in the alphabet array
  □ Every edge's writeSymbol is in the alphabet array
  □ Every edge's source is a valid vertex id
  □ Every edge's target is a valid vertex id
  □ Every state has at least one outgoing edge (no dead ends except r0 and q_infinite_loop)
  □ q_infinite_loop has self-loops for both "1" and "b"

CLEANUP:
  □ All X/Y/Z markers are erased before r0
  □ All * and # delimiters are erased before r0
  □ Result ones are consecutive (no gaps)
  □ Only "1"s and "b"s remain on tape at r0

ADDITION SPECIFIC:
  □ "*" is erased (not replaced with "1")
  □ Exactly ONE "1" is erased from right end after merge
  □ f(5,4) would produce 10 ones (= encodes 9) ✓
`;

		const result = await model.generateContent(`${systemInstruction}\n\nUser Request: ${prompt}`);
		const response = await result.response;
		const text = response.text();

		// Parse the JSON strictly to ensure it's valid
		const graphData = JSON.parse(text);

		return NextResponse.json({ success: true, graph: graphData });
	} catch (error: any) {
		console.error('Gemini API Error:', error);
		return NextResponse.json(
			{ error: error.message || 'Failed to generate graph' },
			{ status: 500 }
		);
	}
}
