import SingleGraphComponent from '@/ui/singleGraph/SingleGraphComponent';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../../../firebaseConfigs';
import { Graph } from '@/ui/home/HomeComponent';

export default async function GraphPage({ params }: { params: Promise<{ id: string }> }) {
	const resolvedParams = await params;
	const { id } = resolvedParams;

	let initialGraph: Graph | null = null;
	let fetchError: string | null = null;

	try {
		const docRef = doc(db, 'graphs', id);
		const docSnap = await getDoc(docRef);

		if (docSnap.exists()) {
			initialGraph = docSnap.data() as Graph;
		} else {
			fetchError = 'Graph not found.';
		}
	} catch (error: any) {
		console.error('Server fetch error:', error);
		// Note: since this is an unauthenticated server request matching secured Firestore rules,
		// it will likely result in a "Missing or insufficient permissions." error unless the database rules are open.
		fetchError = error.message || 'Failed to fetch graph data.';
	}

	return <SingleGraphComponent graphId={id} initialGraph={initialGraph} serverError={fetchError} />;
}
