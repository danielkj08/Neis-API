import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import { z } from "zod";
import { searchSchool, getMeal, getTimetable } from "./neis.js";
const server = new McpServer({
    name: "neis-mcp-server",
    version: "1.0.0"
});
// Tool 1: search_school
server.tool("search_school", "학교 이름을 입력하여 학교 정보(교육청 코드, 학교 코드, 학교 종류)를 검색합니다.", {
    schoolName: z.string().describe("검색할 학교 이름 (예: 한민고등학교)")
}, async ({ schoolName }) => {
    try {
        const schools = await searchSchool(schoolName);
        if (schools.length === 0) {
            return {
                content: [{ type: "text", text: "검색된 학교가 없습니다." }]
            };
        }
        const resultText = schools.map(s => `학교명: ${s.SCHUL_NM}\n교육청 코드(ATPT_OFCDC_SC_CODE): ${s.ATPT_OFCDC_SC_CODE}\n학교 코드(SD_SCHUL_CODE): ${s.SD_SCHUL_CODE}\n학교 종류: ${s.SCHUL_KND_SC_NM}`).join("\n\n");
        return {
            content: [{ type: "text", text: resultText }]
        };
    }
    catch (error) {
        return {
            content: [{ type: "text", text: `Error: ${error.message}` }],
            isError: true
        };
    }
});
// Tool 2: get_meal
server.tool("get_meal", "특정 학교의 특정 날짜 급식 정보를 가져옵니다.", {
    officeCode: z.string().describe("교육청 코드 (ATPT_OFCDC_SC_CODE)"),
    schoolCode: z.string().describe("학교 코드 (SD_SCHUL_CODE)"),
    date: z.string().describe("날짜 (YYYYMMDD 형식, 예: 20260811)")
}, async ({ officeCode, schoolCode, date }) => {
    try {
        const meals = await getMeal(officeCode, schoolCode, date);
        if (meals.length === 0) {
            return {
                content: [{ type: "text", text: "해당 날짜의 급식 정보가 없습니다." }]
            };
        }
        const resultText = meals.map((m) => `[${m.MMEAL_SC_NM}] ${m.MLSV_YMD}\n${m.DDISH_NM.replace(/<br\/>/g, '\n')}\n칼로리: ${m.CAL_INFO}`).join("\n\n");
        return {
            content: [{ type: "text", text: resultText }]
        };
    }
    catch (error) {
        return {
            content: [{ type: "text", text: `Error: ${error.message}` }],
            isError: true
        };
    }
});
// Tool 3: get_timetable
server.tool("get_timetable", "특정 학교의 특정 날짜 시간표 정보를 가져옵니다.", {
    officeCode: z.string().describe("교육청 코드 (ATPT_OFCDC_SC_CODE)"),
    schoolCode: z.string().describe("학교 코드 (SD_SCHUL_CODE)"),
    schoolType: z.string().describe("학교 종류 (초등학교, 중학교, 고등학교, 특수학교 중 하나)"),
    grade: z.string().describe("학년 (예: 1)"),
    classNm: z.string().describe("반 (예: 1)"),
    date: z.string().describe("날짜 (YYYYMMDD 형식, 예: 20260811)")
}, async ({ officeCode, schoolCode, schoolType, grade, classNm, date }) => {
    try {
        const timetable = await getTimetable(officeCode, schoolCode, schoolType, grade, classNm, date);
        if (timetable.length === 0) {
            return {
                content: [{ type: "text", text: "해당 날짜의 시간표 정보가 없습니다." }]
            };
        }
        const resultText = timetable.map((t) => `${t.PERIO}교시: ${t.ITRT_CNTNT}`).join("\n");
        return {
            content: [{ type: "text", text: `[시간표 - ${date}]\n${resultText}` }]
        };
    }
    catch (error) {
        return {
            content: [{ type: "text", text: `Error: ${error.message}` }],
            isError: true
        };
    }
});
const app = express();
let transport;
app.get("/mcp", async (req, res) => {
    console.log("New SSE connection established");
    transport = new SSEServerTransport("/message", res);
    await server.connect(transport);
});
app.post("/message", async (req, res) => {
    if (!transport) {
        res.status(400).send("No active SSE connection");
        return;
    }
    console.log("Received message on /message");
    await transport.handlePostMessage(req, res);
});
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`NEIS MCP Server running with SSE on port ${PORT}`);
    console.log(`SSE URL: http://localhost:${PORT}/mcp`);
});
