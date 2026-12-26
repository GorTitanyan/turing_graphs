import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { db } from '../../../../firebaseConfigs';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');

const MAX_PROMPT_LENGTH = 1000;
const ALLOWED_ROLES = ['friend', 'admin'];
const AUTH_TIMEOUT_MS = 10000;

/** Asks Google who the token belongs to. Returns null if the token is not valid. */
async function getUidFromToken(idToken: string): Promise<string | null> {
	const { apiKey } = db.app.options;
	const res = await fetch(
		`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`,
		{
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ idToken }),
			cache: 'no-store',
			signal: AbortSignal.timeout(AUTH_TIMEOUT_MS)
		}
	);

	// 400 means a bad, expired or disabled login. Anything else is a problem on our side.
	if (res.status === 400) return null;
	if (!res.ok) throw new Error(`Token lookup failed with status ${res.status}`);

	const data = await res.json();
	return data.users?.[0]?.localId ?? null;
}

/** Reads the role with the user's own token, so the Firestore rules still apply. */
async function getUserRole(uid: string, idToken: string): Promise<string | null> {
	const { projectId } = db.app.options;
	const res = await fetch(
		`https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
		{
			headers: { Authorization: `Bearer ${idToken}` },
			cache: 'no-store',
			signal: AbortSignal.timeout(AUTH_TIMEOUT_MS)
		}
	);

	if (res.status === 403 || res.status === 404) return null;
	if (!res.ok) throw new Error(`Role lookup failed with status ${res.status}`);

	const data = await res.json();
	return data.fields?.role?.stringValue ?? null;
}

export async function POST(req: Request) {
	try {
		const idToken = req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
		if (!idToken) {
			return NextResponse.json({ error: 'Please sign in to use AI generation.' }, { status: 401 });
		}

		let role: string | null;
		try {
			const uid = await getUidFromToken(idToken);
			if (!uid) {
				return NextResponse.json(
					{ error: 'Your login is not valid. Please sign in again.' },
					{ status: 401 }
				);
			}
			role = await getUserRole(uid, idToken);
		} catch (error) {
			console.error('Access check error:', error);
			return NextResponse.json(
				{ error: 'Could not check your access. Please try again.' },
				{ status: 503 }
			);
		}

		if (!role || !ALLOWED_ROLES.includes(role)) {
			return NextResponse.json(
				{ error: 'Your account does not have access to AI generation.' },
				{ status: 403 }
			);
		}

		if (!process.env.GEMINI_API_KEY) {
			return NextResponse.json(
				{ error: 'Gemini API Key is not configured on the server.' },
				{ status: 500 }
			);
		}

		const body = await req.json().catch(() => null);
		const prompt = body?.prompt;

		if (typeof prompt !== 'string' || !prompt.trim()) {
			return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
		}

		if (prompt.length > MAX_PROMPT_LENGTH) {
			return NextResponse.json(
				{ error: `Prompt must be ${MAX_PROMPT_LENGTH} characters or shorter` },
				{ status: 400 }
			);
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
CRITICAL ENCODING RULE: Input x is (x+1) ones. Output f(x,y) must be f(x,y)+1 ones.
For two-argument functions, tape = [(x+1) ones] * [(y+1) ones].

── 4.1 ADDITION: f(x,y) = x+y ──
Tape: (x+1) ones, *, (y+1) ones.
Goal: x+y+1 ones (encodes x+y). No extra symbols needed.
Alphabet: ["1", "*", "Λ"]
Algorithm (erase separator, then erase one trailing 1):
  q0: read "1" → write "1", R, stay q0 (scan right over x-block)
  q0: read "*" → write "Λ", R, go q1 (erase the * separator)
  q1: read "1" → write "1", R, stay q1 (scan right over y-block)
  q1: read "Λ" → write "Λ", L, go q2 (reached end of y-block)
  q2: read "1" → write "Λ", S, go r0 (erase rightmost 1, halt)
  States: q0, q1, q2, r0 (4 vertices, 5 edges)
  Result: (x+1)+(y+1) ones minus 1 erased = x+y+1 ones ✓ (with Λ gap where * was)
Verify: f(2,3)=5. Tape "111*1111" → erase * → "111Λ1111" → erase last 1 → "111Λ111Λ" = 6 ones = encodes 5 ✓

── 4.2 DOT-MINUS (MONUS): f(x,y) = max(x−y, 0) ──
Tape: (x+1) ones, *, (y+1) ones.
Goal: max(x-y,0)+1 ones. No extra symbols needed.
Alphabet: ["1", "*", "Λ"]
Key math: we cancel y pairs (NOT y+1). Cancel 1 from y-block and 1 from x-block, y times.
  After y cancellations: x-block has (x+1)-y = x-y+1 ones ✓. y-block has (y+1)-y = 1 one left.
  Then erase that last y "1", erase "*", cleanup → x-y+1 contiguous ones.
  If x < y: x-block exhausted before y rounds finish → result is "1" (encodes 0).
Algorithm states:
  q0: read "1" → "1", R, q0. read "*" → "*", R, q1 (scan past x-block to find *)
  q1: read "1" → "Λ", L, q2. read "Λ" → y exhausted, L, q5 (q1 tries to erase next y "1")
  q2: read "*" → "*", L, q3. read "Λ" → "Λ", L, q2 (scan left past gaps to find *)
  q3: read "1" → "Λ", R, q4. read "Λ" → x exhausted, go q6 (erase one x "1" left of *)
  q4: scan right back to y-block → q1 loop (find next y "1")
  q5 (y done): erase *, erase remaining last y "1", compact remaining x ones → r0
  q6 (x < y): erase everything, write single "1" → r0
Verify: f(5,2)=3. x=6 ones, y=3 ones. Cancel 2 pairs → x has 4 ones, y has 1 one.
  Erase last y one, erase * → 4 ones = encodes 3 ✓
Verify: f(1,3)=0. x=2 ones, y=4 ones. Cancel 2 pairs → x exhausted. Write "1" = encodes 0 ✓

── 4.3 MULTIPLICATION: f(x,y) = x*y ──
Tape: (x+1) ones, *, (y+1) ones.
Goal: x*y+1 ones.
Alphabet: ["1", "*", "X", "#", "Λ"]
Algorithm:
  Phase 0 — Adjust to exact counts:
    Erase FIRST "1" of x-block → x ones remain (exact x).
    Find LAST "1" of y-block, write "#" → y ones remain (exact y). "#" separates y from result region.
    If x=0 (x-block empty after erase): result is 0 → write "1", cleanup, halt.
    If y=0 (y-block empty after erase): result is 0 → write "1", cleanup, halt.
  Phase 1 — Repeated copying (x*y ones into result):
    For each "1" in y-block:
      Mark it "X" (so we don't recount it).
      For each "1" in x-block:
        Mark it "X".
        Go right past "#" to end of result region. Write "1". Return left.
        Restore x's "X" back to "1".
      After all x ones copied once → 1 copy of x added to result.
      Move to next y "1" (restore previous X in y? No, leave y's X to track progress).
    After all y ones processed: result has x*y ones.
  Phase 2 — Add encoding offset:
    Write one more "1" at end of result → x*y+1 ones ✓.
  Phase 3 — Cleanup:
    Erase x-block, *, y-block (all X markers), "#". Result = x*y+1 ones.
    Rewind head to first result "1" → r0.
  Verify: f(2,3)=6. x-block: 3→2 ones. y-block: 4→3 ones. Copy 2 ones × 3 = 6 ones + 1 = 7 ones. Encodes 6 ✓.

── 4.4 INTEGER DIVISION: f(x,y) = x÷y (only when y divides x) ──
Tape: (x+1) ones, *, (y+1) ones.
Goal: (x÷y)+1 ones. If y∤x → q_infinite_loop.
Alphabet: ["1", "*", "X", "#", "Λ"]
Algorithm:
  Phase 0 — Adjust:
    Erase first "1" of x-block → x ones. Erase first "1" of y-block → y ones.
    Write "#" after y-block for result region.
  Phase 1 — Repeated subtraction:
    For each "1" in y-block, mark it "X", find a "1" in x-block, mark it "X".
    If all y ones matched: one full subtraction done → write "1" in result region after "#".
    Restore all X→"1" in y-block. Leave x's X as X (consumed).
    Repeat until x-block has no "1" left.
  Phase 2 — Check remainder:
    If x-block fully consumed (all X, no 1): division exact → result has x/y ones.
    Write one more "1" → x/y+1 ones ✓. Cleanup → r0.
    If x-block has leftover "1"s (not fully consumed): remainder ≠ 0 → q_infinite_loop.

── 4.5 MODULO: f(x,y) = x mod y ──
Tape: (x+1) ones, *, (y+1) ones.
Goal: (x mod y)+1 ones.
Alphabet: ["1", "*", "X", "Λ"]
Algorithm: same as division but keep the remainder instead of counting subtractions.
  Phase 0: adjust to exact counts (erase first 1 from each block). x ones, y ones.
  Phase 1: repeatedly subtract y from x using zig-zag X cancellation (same as division Phase 1).
  When x < y (can't subtract anymore): remaining x ones = x mod y.
  Phase 2: write one more "1" → (x mod y)+1 ones ✓. Cleanup → r0.
  If y=0 → q_infinite_loop.

── 4.6 PARITY CHECK: f(x) = 1 if x is even, 0 if x is odd ──
Tape: (x+1) ones (single argument).
Goal: "11" if even (encodes 1), "1" if odd (encodes 0).
Alphabet: ["1", "Λ"]
Algorithm:
  Key insight: x is even ↔ x+1 is odd ↔ odd number of "1"s on tape.
  Two states toggle:
    q0 (start, "even count so far"): read "1" → "1", R, go q1
    q1 ("odd count so far"): read "1" → "1", R, go q0
  On reaching "Λ":
    q0 sees "Λ": we read even number of 1s → x+1 is even → x is odd
      → erase all, write "1" (encodes 0), halt r0.
    q1 sees "Λ": we read odd number of 1s → x+1 is odd → x is even
      → erase all, write "11" (encodes 1), halt r0.
  States: q0, q1, q2 (cleanup), r0.

── 4.7 COMPARISON: f(x,y) = 1 if x≥y, else 0 ──
Tape: (x+1) ones, *, (y+1) ones.
Goal: "11" if x≥y (encodes 1), "1" if x<y (encodes 0).
Alphabet: ["1", "*", "X", "Λ"]
Algorithm (zig-zag cancellation):
  q0: find rightmost "1" in x-block (go right to *, then L). Mark it "X". Go right past * to y-block.
  q1: find leftmost "1" in y-block. Mark it "X". Go left back to x-block.
  Repeat q0-q1 until one side runs out.
  If y exhausted first (no "1" in y, only X): x≥y → erase all, write "11" → r0.
  If x exhausted first (no "1" in x, only X): x<y → erase all, write "1" → r0.
  If both exhaust simultaneously: x=y → x≥y is true → write "11" → r0.

── 4.8 CONSTANT SUBTRACTION: f(x) = x−c (for constant c) ──
Tape: (x+1) ones.
Goal: (x-c)+1 = x-c+1 ones. If x<c → q_infinite_loop.
Alphabet: ["1", "Λ"]
Algorithm: scan to rightmost "1", erase exactly c ones from right end.
  Use c sequential states, each erasing one "1" and moving L.
  After c erasures: x+1-c = x-c+1 ones remain ✓.
  If fewer than c+1 ones: hit Λ before finishing → q_infinite_loop.
  Example f(x)=x-4: states q0(scan R), q1(erase 1st, L), q2(erase 2nd, L), q3(erase 3rd, L), q4(erase 4th, L), then r0.

── 4.9 SQUARING: f(x) = x² ──
Tape: (x+1) ones.
Goal: x²+1 ones.
Algorithm: duplicate input to get (x+1) ones * (x+1) ones, then run multiplication.
  Phase 0: copy (x+1) ones, write *, copy again → have "(x+1) ones * (x+1) ones".
  Phase 1-3: run multiplication algorithm from 4.3.
  Alphabet: ["1", "*", "X", "#", "Λ"]

── 4.10 CONDITIONALS ──
For "if CONDITION then A else B":
  Step 1: implement CONDITION as a sub-machine that branches to two different states.
  Step 2: from the "true" branch state, implement function A leading to r0.
  Step 3: from the "false" branch state, implement function B leading to r0.
  Both branches must do full cleanup before r0.

Examples:
  "if x is even then f(x) else g(x)": use parity toggle (4.6) as condition.
    q0/q1 toggle on 1s. On Λ: q0→false branch, q1→true branch.
  "if x≥y then x-y else 0": use comparison (4.7) as condition, then compute subtraction or write "1".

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
  3. Erase all original input blocks (only result ones remain)
  4. Result ones must be CONSECUTIVE (no Λ gaps) — use compaction if needed
  5. Final tape: Λ...Λ [result ones] Λ...Λ
  6. Head must be positioned on or adjacent to the result block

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
    Leave as empty string "" if hasInfiniteLoop is false.

═══════════════════════════════════════════
SECTION 9: SELF-VERIFICATION (DO THIS BEFORE OUTPUTTING)
═══════════════════════════════════════════
For EVERY generated machine, trace through f(small inputs) step by step:
  1. Write out the initial tape
  2. Execute each state transition
  3. Count final ones on tape
  4. Verify: final_ones == expected_result + 1

Checklist:
  □ Result one-count = expected value + 1
  □ q0 exists, r0 exists
  □ q_infinite_loop exists if function can produce non-integer/undefined result
  □ All state IDs are q(number), r(number), or q_infinite_loop — NO other formats
  □ Every state has outgoing edge(s) (no dead ends except r0 and q_infinite_loop)
  □ All symbols in edges exist in alphabet array
  □ All X/Y/#/* cleaned up before r0
  □ hasInfiniteLoop and infiniteLoopReason are set correctly in meta
  □ NO duplicate edges (same source + same readSymbol should appear at most once)

═══════════════════════════════════════════
SECTION 10: MINIMALISM RULE
═══════════════════════════════════════════
Only add symbols beyond ["1", "*", "Λ"] when ABSOLUTELY necessary:
  - Addition: NEVER needs extra symbols.
  - Dot-minus subtraction: NEVER needs extra symbols.
  - Parity: NEVER needs extra symbols.
  - Constant subtraction: NEVER needs extra symbols.
  - Comparison: needs "X" only.
  - Multiplication: needs "X", "#" (unavoidable for copy loop + result region).
  - Division: needs "X", "#" (unavoidable).
  - Squaring: needs "X", "#" (multiplication sub-machine).

If you added a symbol, verify the algorithm truly cannot work without it.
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
