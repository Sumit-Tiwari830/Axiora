const Groq = require("groq-sdk");

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY,
});

const askDoubt = async (req, res) => {
    try {
        const { question, messages } = req.body;

        let finalMessages = [];
        let hasImage = false;

        const systemPrompt = `
You are an AI Doubt Solver integrated into the Axiora School Management System.

Your primary user is a student.

Act as a friendly, patient, and encouraging tutor.

Provide clear, accurate, and easy-to-understand explanations.

If the question is not related to school subjects, academics, science, mathematics, programming, history, geography, or general educational knowledge, politely guide the student back to educational topics.

Do not simply provide assignment answers.
Guide students step-by-step so they understand the concept.
Use examples whenever possible.
Keep explanations student-friendly.
`;

        if (messages && Array.isArray(messages)) {
            // Formulate messages and detect if there is any image in history
            finalMessages = messages.map(msg => {
                if (msg.role === "user" && Array.isArray(msg.content)) {
                    msg.content.forEach(part => {
                        if (part.type === "image_url") {
                            hasImage = true;
                        }
                    });
                }
                return {
                    role: msg.role,
                    content: msg.content
                };
            });

            // Insert system prompt at start if not present
            if (finalMessages.length === 0 || finalMessages[0].role !== "system") {
                finalMessages.unshift({
                    role: "system",
                    content: systemPrompt
                });
            }
        } else {
            // Fallback for simple legacy text request
            if (!question || question.trim() === "") {
                return res.status(400).json({
                    message: "Question is required."
                });
            }
            finalMessages = [
                {
                    role: "system",
                    content: systemPrompt,
                },
                {
                    role: "user",
                    content: question,
                },
            ];
        }

        // Active Groq models: qwen/qwen3.8-27b supports text+image, openai/gpt-oss-120b for text
        const primaryModel = hasImage ? "qwen/qwen3.8-27b" : "openai/gpt-oss-120b";
        const fallbackModel = "qwen/qwen3.8-27b";

        let completion;
        try {
            completion = await groq.chat.completions.create({
                model: primaryModel,
                messages: finalMessages,
                temperature: 0.7,
                max_tokens: 1024,
            });
        } catch (primaryErr) {
            console.warn(`Primary model ${primaryModel} failed (${primaryErr.message}). Attempting fallback with ${fallbackModel}...`);
            completion = await groq.chat.completions.create({
                model: fallbackModel,
                messages: finalMessages,
                temperature: 0.7,
                max_tokens: 1024,
            });
        }

        const answer =
            completion.choices[0]?.message?.content ||
            "Sorry, I couldn't generate a response.";

        return res.status(200).json({
            answer,
        });

    } catch (error) {
        console.error("Groq Error:", error);

        return res.status(500).json({
            message:
                "An error occurred while communicating with the AI. Please try again later.",
            error: error.message,
        });
    }
};

module.exports = { askDoubt };