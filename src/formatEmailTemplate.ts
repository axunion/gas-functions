/**
 * Formats an email template by replacing placeholders with data values.
 * Placeholders should be in the format {{key}} (e.g., {{name}}, {{orderNumber}}).
 * Placeholders without a matching key are left unchanged.
 *
 * With format "html", values are HTML-escaped for use in element text and quoted attributes.
 * Escaping does not make a URL safe: never put untrusted values into href or src.
 *
 * @param params - Parameters for formatting.
 * @param params.template - The email template string with placeholders.
 * @param params.data - An object where keys correspond to placeholder names (without curly braces and trimmed) and values are the replacement strings or numbers.
 * @param params.format - "html" for HTML bodies (values are escaped), "text" for plain-text bodies (values are inserted as-is).
 * @returns The formatted email template string.
 */
function formatEmailTemplate_(params: {
	template: string;
	data: { [key: string]: string | number };
	format: "text" | "html";
}): string {
	const { template, data, format } = params;

	const escapeHtml = (value: string) =>
		value
			.replace(/&/g, "&amp;")
			.replace(/</g, "&lt;")
			.replace(/>/g, "&gt;")
			.replace(/"/g, "&quot;")
			.replace(/'/g, "&#39;");

	return template.replace(/\{\{(.+?)\}\}/g, (match, key: string) => {
		const trimmedKey = key.trim();

		if (!Object.hasOwn(data, trimmedKey)) {
			return match;
		}

		const value = String(data[trimmedKey]);
		return format === "text" ? value : escapeHtml(value);
	});
}

export { formatEmailTemplate_ };
