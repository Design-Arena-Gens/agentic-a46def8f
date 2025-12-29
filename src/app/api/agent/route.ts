import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";

export const runtime = "nodejs";

const requestSchema = z.object({
  prompt: z.string().min(1, "A prompt is required."),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
        turnId: z.string().optional(),
      }),
    )
    .default([]),
});

const planSchema = z.object({
  goal: z.string(),
  rationale: z.string().optional(),
  steps: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        objective: z.string(),
        expectedOutcome: z.string().optional(),
      }),
    )
    .min(1),
});

const stepSchema = z.object({
  reasoning: z.string(),
  output: z.string(),
  recommendations: z.array(z.string()).optional(),
  confidence: z.number().min(0).max(1).optional(),
});

const finalSchema = z.object({
  answer: z.string(),
  highlights: z.array(z.string()).optional(),
  nextActions: z.array(z.string()).optional(),
});

const plannerModel = process.env.OPENAI_PLANNER_MODEL ?? "gpt-4o-mini";
const executorModel = process.env.OPENAI_EXECUTOR_MODEL ?? "gpt-4o-mini";
const synthesizerModel =
  process.env.OPENAI_SYNTHESIZER_MODEL ?? "gpt-4o-mini";

export async function POST(request: NextRequest) {
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      {
        error:
          "Missing OPENAI_API_KEY environment variable. Set it in Vercel project settings.",
      },
      { status: 500 },
    );
  }

  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  let parsedBody;
  try {
    const body = await request.json();
    parsedBody = requestSchema.parse(body);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request payload.", details: error.format() },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Unable to read request payload." },
      { status: 400 },
    );
  }

  const { prompt, history } = parsedBody;

  try {
    const plan = await createPlan(client, prompt, history);

    const stepResults = [];
    for (const step of plan.steps) {
      const result = await executePlanStep(
        client,
        prompt,
        step,
        history,
        stepResults,
      );
      stepResults.push({
        ...step,
        output: result.output,
        reasoning: result.reasoning,
        recommendations: result.recommendations ?? [],
        confidence: result.confidence ?? null,
      });
    }

    const final = await synthesizeAnswer(
      client,
      prompt,
      plan,
      stepResults,
      history,
    );

    return NextResponse.json({
      plan,
      steps: stepResults,
      final,
      model: {
        planner: plannerModel,
        executor: executorModel,
        synthesizer: synthesizerModel,
      },
    });
  } catch (error) {
    console.error("Agent pipeline failure:", error);

    return NextResponse.json(
      {
        error: "Failed to run agent pipeline.",
        details:
          error instanceof Error ? error.message : "Unknown error occurred.",
      },
      { status: 500 },
    );
  }
}

async function createPlan(
  client: OpenAI,
  prompt: string,
  history: Array<{ role: string; content: string }>,
) {
  const historySummary = history
    .map((message) => `${message.role.toUpperCase()}: ${message.content}`)
    .slice(-6)
    .join("\n");

  const completion = await client.chat.completions.create({
    model: plannerModel,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are an elite strategy agent. Produce focused execution plans in JSON with fields goal, rationale, and steps (array of {id, title, objective, expectedOutcome}).",
      },
      {
        role: "user",
        content: `History:\n${historySummary || "None"}\n\nObjective:\n${prompt}`,
      },
    ],
  });

  const content = completion.choices[0]?.message?.content ?? "{}";

  return planSchema.parse(JSON.parse(content));
}

async function executePlanStep(
  client: OpenAI,
  prompt: string,
  step: {
    id: string;
    title: string;
    objective: string;
    expectedOutcome?: string;
  },
  history: Array<{ role: string; content: string }>,
  completedSteps: Array<{
    id: string;
    title: string;
    objective: string;
    output: string;
  }>,
) {
  const completion = await client.chat.completions.create({
    model: executorModel,
    temperature: 0.4,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are an execution agent. Using prior step outcomes, complete the current task. Return JSON {reasoning, output, recommendations?, confidence?}.",
      },
      {
        role: "user",
        content: JSON.stringify(
          {
            overallObjective: prompt,
            currentStep: step,
            completedSteps,
            conversation: history.slice(-6),
          },
          null,
          2,
        ),
      },
    ],
  });

  const content = completion.choices[0]?.message?.content ?? "{}";
  return stepSchema.parse(JSON.parse(content));
}

async function synthesizeAnswer(
  client: OpenAI,
  prompt: string,
  plan: z.infer<typeof planSchema>,
  steps: Array<{
    id: string;
    title: string;
    objective: string;
    output: string;
    reasoning?: string;
    recommendations?: string[];
    confidence?: number | null;
  }>,
  history: Array<{ role: string; content: string }>,
) {
  const completion = await client.chat.completions.create({
    model: synthesizerModel,
    temperature: 0.3,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content:
          "You are a master synthesis agent. Blend the plan and step outputs into a concise, actionable answer. Return JSON {answer, highlights?, nextActions?}.",
      },
      {
        role: "user",
        content: JSON.stringify(
          {
            objective: prompt,
            plan,
            steps,
            conversationTail: history.slice(-6),
          },
          null,
          2,
        ),
      },
    ],
  });

  const content = completion.choices[0]?.message?.content ?? "{}";
  return finalSchema.parse(JSON.parse(content));
}
