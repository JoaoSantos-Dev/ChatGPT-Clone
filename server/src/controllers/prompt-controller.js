const deepseek = require("../config/deepseek");
const InputPrompt = require("../models/input-prompt");

module.exports = {
    async sendText(req, res) {
        const inputModel = new InputPrompt(req.body);
        try {
                const response = await deepseek.createCompletion({
                    model: "deepseek-chat",
                    prompt: inputModel.prompt
                });

                return res.status(200).json({
                    success: true,
                    data: response.choices[0].text
                });
        } catch (error) {
            return res.status(400).json({ 
                success: false,
                error: error.message || "there was an issue on the server"
             });
        }
    }
};
