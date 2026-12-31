import js from "@eslint/js";
import globals from "globals";
import hooks from "eslint-plugin-react-hooks";

export default [
	{ ignores: ["**/build/**", "**/.netlify/**"] },
	{
		files: ["*/src/**/*.{js,jsx}", "shared/*.js", "functions/**/*.js"],
		languageOptions: {
			globals: globals.browser,
			parserOptions: { ecmaFeatures: { jsx: true } },
		},
		plugins: { "react-hooks": hooks },
		rules: {
			...js.configs.recommended.rules,
			"react-hooks/rules-of-hooks": "error",
			"react-hooks/exhaustive-deps": "warn",
		},
	},
	{
		files: ["functions/**/*.js"],
		languageOptions: { globals: globals.node },
	},
];
