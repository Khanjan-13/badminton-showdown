
export default async function handler(req, res) {
    // Only allow POST requests
    if (req.method !== "POST") {
        return res.status(405).json({
            success: false,
            message: "Method not allowed",
        });
    }

    try {
        const gasUrl = process.env.GAS_API_URL;

        if (!gasUrl) {
            throw new Error("GAS_API_URL is not configured");
        }

        const response = await fetch(gasUrl, {
            method: "POST",
            headers: {
                "Content-Type": "text/plain;charset=utf-8",
            },
            body: JSON.stringify(req.body),
            redirect: "follow",
        });

        const responseText = await response.text();

        let result;

        try {
            result = JSON.parse(responseText);
        } catch {
            throw new Error("Invalid response received from Apps Script");
        }

        return res.status(200).json(result);

    } catch (error) {
        console.error("API proxy error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to connect to tournament backend",
        });
    }
}
