// Vercel Serverless Function: /api/generate-steps.js
// Add GEMINI_API_KEY in Vercel Project Settings -> Environment Variables.

const STAGE_PLANS = {
  5: [
    ["Base Construction", "Draw only light construction shapes and main tilt/center axis matching the subject on pure white paper."],
    ["Structure & Guides", "Keep Step 1 and add outer contour blocks and major feature placement lines."],
    ["Clean Line Art", "Clean pencil outlines of the entire subject on pure white paper; erase heavy guides."],
    ["Mid-Tone Shading", "Add soft graphite mid-tone shading and shadow shapes matching the light source."],
    ["Final Drawing", "Finished realistic pencil drawing matching the uploaded photo exactly."]
  ],
  6: [
    ["Base Sphere / Frame", "Draw only light Loomis sphere (or main bounding box) and center tilt axes on pure white paper."],
    ["Head / Body Guides", "Keep Step 1 and add jawline/ear placement or main body angles and rough feature guides."],
    ["Clean Line Art", "Clean pencil line-art contour of all features and hair/edges on pure white paper."],
    ["Light Shading Pass", "Add light first-layer graphite shading to establish major shadow planes."],
    ["Deep Shading & Flow", "Build mid-tones, dark shadows, and hair/surface texture strokes."],
    ["Final Portrait", "Finished high-contrast realistic pencil drawing matching the uploaded photo."]
  ],
  9: [
    ["Base Sphere / Box", "Draw only the initial construction circle/box and tilt axis on pure white paper."],
    ["Outer Structure", "Add outer head/body silhouette and proportion thirds."],
    ["Feature Alignment", "Mark eye/brow/nose/mouth (or wheel/window/part) alignment guidelines."],
    ["Rough Hair / Volume", "Sketch rough hair/outer volume shapes without heavy details."],
    ["Refined Contours", "Draw accurate, clean outlines for every major feature."],
    ["Clean Line Art", "Finalize crisp pencil line art, removing rough construction marks."],
    ["Light Shading", "Lay down soft base shadows across the shadow side."],
    ["Mid-Tone Rendering", "Build smooth mid-tones, depth, and surface textures."],
    ["Final Details", "Finished realistic pencil drawing matching the uploaded photo with crisp highlights."]
  ]
};

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(501).json({ error: "GEMINI_API_KEY is not configured." });

  try {
    const { image, stepCount = "6", subject = "auto" } = req.body || {};
    if (!image) return res.status(400).json({ error: "Image is required." });

    const count = Number(stepCount) || 6;
    const plan = STAGE_PLANS[count] || STAGE_PLANS[6];
    const base64Data = image.includes(",") ? image.split(",")[1] : image;
    const mimeType = image.startsWith("data:image/png") ? "image/png" : "image/jpeg";

    const steps = [];
    for (let i = 0; i < plan.length; i++) {
      const [title, instruction] = plan[i];
      const prompt = `Subject: ${subject}. Drawing tutorial Step ${i + 1} of ${plan.length} (${title}). ${instruction} Output ONLY the pencil sketch drawing on pure white paper, matching the exact pose and likeness of the uploaded photo.`;

      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: prompt },
                { inlineData: { mimeType, data: base64Data } }
              ]
            }]
          })
        }
      );

      const json = await r.json();
      const part = json?.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (!part?.inlineData?.data) {
        return res.status(502).json({ error: `Missing image output at step ${i + 1}` });
      }
      steps.push({
        title,
        tip: instruction,
        image: `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`
      });
    }

    return res.status(200).json({ steps });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Generation failed" });
  }
}
