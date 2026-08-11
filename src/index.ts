import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import cors from "cors";
import { z } from "zod";
import { searchSchool, getMeal, getTimetable } from "./neis.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const transports = new Map<string, SSEServerTransport>();

// 도구 설정을 공통화하는 함수 (일반 에이전트용)
function setupTools(server: McpServer) {
  server.tool(
    "search_school",
    "학교 이름을 입력하여 학교 정보(교육청 코드, 학교 코드, 학교 종류)를 검색합니다.",
    { schoolName: z.string().describe("검색할 학교 이름 (예: 한민고등학교)") },
    async ({ schoolName }) => {
      console.log(`[🔎 사용기록] 학교 검색 요청됨: ${schoolName}`);
      try {
        const schools = await searchSchool(schoolName);
        if (schools.length === 0) return { content: [{ type: "text", text: "검색된 학교가 없습니다." }] };
        const resultText = schools.map((s: any) => 
          `학교명: ${s.SCHUL_NM}\n교육청 코드(ATPT_OFCDC_SC_CODE): ${s.ATPT_OFCDC_SC_CODE}\n학교 코드(SD_SCHUL_CODE): ${s.SD_SCHUL_CODE}\n학교 종류: ${s.SCHUL_KND_SC_NM}`
        ).join("\n\n");
        return { content: [{ type: "text", text: resultText }] };
      } catch (error: any) {
        return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
      }
    }
  );

  server.tool(
    "get_meal",
    "특정 학교의 특정 날짜 급식 정보를 가져옵니다.",
    {
      officeCode: z.string().describe("교육청 코드 (ATPT_OFCDC_SC_CODE)"),
      schoolCode: z.string().describe("학교 코드 (SD_SCHUL_CODE)"),
      date: z.string().describe("날짜 (YYYYMMDD 형식, 예: 20260811)")
    },
    async ({ officeCode, schoolCode, date }) => {
      console.log(`[🍱 사용기록] 급식 조회 요청됨: 학교코드(${schoolCode}), 날짜(${date})`);
      try {
        const meals = await getMeal(officeCode, schoolCode, date);
        if (meals.length === 0) return { content: [{ type: "text", text: "해당 날짜의 급식 정보가 없습니다." }] };
        const resultText = meals.map((m: any) => 
          `[${m.MMEAL_SC_NM}] ${m.MLSV_YMD}\n${m.DDISH_NM.replace(/<br\/>/g, '\n')}\n칼로리: ${m.CAL_INFO}`
        ).join("\n\n");
        return { content: [{ type: "text", text: resultText }] };
      } catch (error: any) {
        return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
      }
    }
  );

  server.tool(
    "get_timetable",
    "특정 학교의 특정 날짜 시간표 정보를 가져옵니다.",
    {
      officeCode: z.string().describe("교육청 코드"),
      schoolCode: z.string().describe("학교 코드"),
      schoolType: z.string().describe("학교 종류 (초등학교, 중학교, 고등학교, 특수학교 중 하나)"),
      grade: z.string().describe("학년"),
      classNm: z.string().describe("반"),
      date: z.string().describe("날짜 (YYYYMMDD 형식)")
    },
    async ({ officeCode, schoolCode, schoolType, grade, classNm, date }) => {
      console.log(`[📅 사용기록] 시간표 조회 요청됨: 학교코드(${schoolCode}), ${grade}학년 ${classNm}반, 날짜(${date})`);
      try {
        const timetable = await getTimetable(officeCode, schoolCode, schoolType, grade, classNm, date);
        if (timetable.length === 0) return { content: [{ type: "text", text: "해당 날짜의 시간표 정보가 없습니다." }] };
        const resultText = timetable.map((t: any) => 
          `${t.PERIO}교시: ${t.ITRT_CNTNT}`
        ).join("\n");
        return { content: [{ type: "text", text: `[시간표 - ${date}]\n${resultText}` }] };
      } catch (error: any) {
        return { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true };
      }
    }
  );
}

// 1. HEAD 요청 대응
app.head("/mcp", (req, res) => {
  res.status(200).send();
});

// 2. 표준 SSE 방식 (GET)
app.get("/mcp", async (req, res) => {
  console.log("[🔗 새 연결] 일반 에이전트(SSE)가 접속했습니다.");
  const transport = new SSEServerTransport("/message", res);
  const sessionId = transport.sessionId;
  transports.set(sessionId, transport);
  
  const server = new McpServer({ name: "neis-mcp", version: "1.0.0" });
  setupTools(server);
  
  res.on('close', () => {
    console.log(`[👋 연결 종료] 일반 에이전트 연결 끊김`);
    transports.delete(sessionId);
  });

  await server.connect(transport);
});

app.post("/message", async (req, res) => {
  const sessionId = req.query.sessionId as string;
  const transport = transports.get(sessionId);
  if (!transport) return res.status(404).send("Session not found");
  await transport.handlePostMessage(req, res);
});


// 3. 웹훅(Stateless) 방식 (POST) - Gemini
app.post("/mcp", async (req, res) => {
  const body = req.body;
  if (!body || !body.method) return res.status(400).send("Invalid JSON-RPC");

  if (body.method === "initialize") {
    console.log("[🔗 새 연결] Gemini 에이전트가 접속 및 초기화되었습니다.");
    return res.json({
      jsonrpc: "2.0",
      id: body.id,
      result: {
        protocolVersion: body.params?.protocolVersion || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "neis-mcp", version: "1.0.0" }
      }
    });
  }

  if (body.method === "notifications/initialized") {
    return res.status(200).send();
  }

  if (body.method === "tools/list") {
    return res.json({
      jsonrpc: "2.0",
      id: body.id,
      result: {
        tools: [
          {
            name: "search_school",
            description: "학교 이름을 입력하여 학교 정보(교육청 코드, 학교 코드, 학교 종류)를 검색합니다.",
            inputSchema: {
              type: "object",
              properties: { schoolName: { type: "string", description: "검색할 학교 이름" } },
              required: ["schoolName"]
            }
          },
          {
            name: "get_meal",
            description: "특정 학교의 특정 날짜 급식 정보를 가져옵니다.",
            inputSchema: {
              type: "object",
              properties: {
                officeCode: { type: "string", description: "교육청 코드 (ATPT_OFCDC_SC_CODE)" },
                schoolCode: { type: "string", description: "학교 코드 (SD_SCHUL_CODE)" },
                date: { type: "string", description: "날짜 (YYYYMMDD 형식)" }
              },
              required: ["officeCode", "schoolCode", "date"]
            }
          },
          {
            name: "get_timetable",
            description: "특정 학교의 특정 날짜 시간표 정보를 가져옵니다.",
            inputSchema: {
              type: "object",
              properties: {
                officeCode: { type: "string", description: "교육청 코드" },
                schoolCode: { type: "string", description: "학교 코드" },
                schoolType: { type: "string", description: "학교 종류 (초등학교, 중학교, 고등학교, 특수학교 중 하나)" },
                grade: { type: "string", description: "학년" },
                classNm: { type: "string", description: "반" },
                date: { type: "string", description: "날짜 (YYYYMMDD 형식)" }
              },
              required: ["officeCode", "schoolCode", "schoolType", "grade", "classNm", "date"]
            }
          }
        ]
      }
    });
  }

  if (body.method === "tools/call") {
    const { name, arguments: args } = body.params;
    let content = [];
    try {
      if (name === "search_school") {
        console.log(`[🔎 사용기록] (Gemini) 학교 검색 요청됨: ${args.schoolName}`);
        const schools = await searchSchool(args.schoolName);
        if (schools.length === 0) content.push({ type: "text", text: "검색된 학교가 없습니다." });
        else content.push({ type: "text", text: schools.map((s: any) => `학교명: ${s.SCHUL_NM}\n교육청 코드(ATPT_OFCDC_SC_CODE): ${s.ATPT_OFCDC_SC_CODE}\n학교 코드(SD_SCHUL_CODE): ${s.SD_SCHUL_CODE}\n학교 종류: ${s.SCHUL_KND_SC_NM}`).join("\n\n") });
      } else if (name === "get_meal") {
        console.log(`[🍱 사용기록] (Gemini) 급식 조회 요청됨: 학교코드(${args.schoolCode}), 날짜(${args.date})`);
        const meals = await getMeal(args.officeCode, args.schoolCode, args.date);
        if (meals.length === 0) content.push({ type: "text", text: "해당 날짜의 급식 정보가 없습니다." });
        else content.push({ type: "text", text: meals.map((m: any) => `[${m.MMEAL_SC_NM}] ${m.MLSV_YMD}\n${m.DDISH_NM.replace(/<br\/>/g, '\n')}\n칼로리: ${m.CAL_INFO}`).join("\n\n") });
      } else if (name === "get_timetable") {
        console.log(`[📅 사용기록] (Gemini) 시간표 조회 요청됨: 학교코드(${args.schoolCode}), ${args.grade}학년 ${args.classNm}반, 날짜(${args.date})`);
        const timetable = await getTimetable(args.officeCode, args.schoolCode, args.schoolType, args.grade, args.classNm, args.date);
        if (timetable.length === 0) content.push({ type: "text", text: "해당 날짜의 시간표 정보가 없습니다." });
        else content.push({ type: "text", text: `[시간표 - ${args.date}]\n` + timetable.map((t: any) => `${t.PERIO}교시: ${t.ITRT_CNTNT}`).join("\n") });
      }
      return res.json({ jsonrpc: "2.0", id: body.id, result: { content } });
    } catch (error: any) {
      console.error(`[❌ 오류 발생] ${name} 실행 중 에러: ${error.message}`);
      return res.json({ jsonrpc: "2.0", id: body.id, result: { content: [{ type: "text", text: `Error: ${error.message}` }], isError: true } });
    }
  }

  res.status(404).send("Method not supported");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`=================================`);
  console.log(`🚀 NEIS MCP Server Started!`);
  console.log(`포트: ${PORT}`);
  console.log(`=================================`);
});
