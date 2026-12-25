/** Inject a minimal Utilities mock into globalThis (base64Decode only). Like real GAS, it returns signed bytes (-128 to 127). */
export const setupUtilities = () => {
	(
		globalThis as unknown as {
			Utilities: { base64Decode: (s: string) => number[] };
		}
	).Utilities = {
		base64Decode: (s: string): number[] =>
			Array.from(new Int8Array(Buffer.from(s, "base64"))),
	};
};
