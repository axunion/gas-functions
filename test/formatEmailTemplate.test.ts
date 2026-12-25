import { describe, expect, it } from "vitest";
import { formatEmailTemplate_ } from "../src/formatEmailTemplate";

describe("formatEmailTemplate_", () => {
	it("replaces a single placeholder", () => {
		const result = formatEmailTemplate_({
			template: "Hello, {{name}}!",
			data: { name: "Alice" },
			format: "text",
		});
		expect(result).toBe("Hello, Alice!");
	});

	it("leaves placeholder unchanged if key not found", () => {
		const result = formatEmailTemplate_({
			template: "Hello, {{name}}!",
			data: {},
			format: "text",
		});
		expect(result).toBe("Hello, {{name}}!");
	});

	it("replaces multiple placeholders", () => {
		const result = formatEmailTemplate_({
			template: "Hello, {{firstName}} {{lastName}}!",
			data: { firstName: "John", lastName: "Doe" },
			format: "text",
		});
		expect(result).toBe("Hello, John Doe!");
	});

	it("replaces numeric values correctly", () => {
		const result = formatEmailTemplate_({
			template: "Your age is {{age}}.",
			data: { age: 30 },
			format: "text",
		});
		expect(result).toBe("Your age is 30.");
	});

	it("handles extra whitespace in placeholder keys", () => {
		const result = formatEmailTemplate_({
			template: "Hello, {{ name }}!",
			data: { name: "Bob" },
			format: "text",
		});
		expect(result).toBe("Hello, Bob!");
	});

	it("replaces values even if they are falsy (0 or empty string)", () => {
		const result = formatEmailTemplate_({
			template: "Count: {{count}}, Message: {{message}}",
			data: { count: 0, message: "" },
			format: "text",
		});
		expect(result).toBe("Count: 0, Message: ");
	});

	it("does not replace empty placeholders", () => {
		const result = formatEmailTemplate_({
			template: "Empty placeholder: {{}}, text.",
			data: { "": "value" },
			format: "text",
		});
		expect(result).toBe("Empty placeholder: {{}}, text.");
	});

	it("escapes values but not the template in html format", () => {
		const result = formatEmailTemplate_({
			template: "<p>{{name}}</p>",
			data: { name: `<a href="//evil">x</a> & 'y'` },
			format: "html",
		});
		expect(result).toBe(
			"<p>&lt;a href=&quot;//evil&quot;&gt;x&lt;/a&gt; &amp; &#39;y&#39;</p>",
		);
	});

	it("inserts values as-is in text format", () => {
		const result = formatEmailTemplate_({
			template: "{{name}}",
			data: { name: "A & B <c>" },
			format: "text",
		});
		expect(result).toBe("A & B <c>");
	});

	it("does not expand placeholders contained in values", () => {
		const result = formatEmailTemplate_({
			template: "{{a}}",
			data: { a: "{{b}}", b: "secret" },
			format: "text",
		});
		expect(result).toBe("{{b}}");
	});
});
