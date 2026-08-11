import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();
const BASE_URL = 'https://open.neis.go.kr/hub';
const API_KEY = process.env.NEIS_API_KEY;
const apiClient = axios.create({
    baseURL: BASE_URL,
});
apiClient.interceptors.request.use((config) => {
    if (!config.params)
        config.params = {};
    config.params.Type = 'json';
    if (API_KEY) {
        config.params.KEY = API_KEY;
    }
    return config;
});
export async function searchSchool(schoolName) {
    try {
        const response = await apiClient.get('/schoolInfo', {
            params: {
                SCHUL_NM: schoolName,
            },
        });
        const data = response.data;
        if (data.RESULT && data.RESULT.CODE !== 'INFO-000') {
            throw new Error(data.RESULT.MESSAGE);
        }
        if (data.schoolInfo && data.schoolInfo[1] && data.schoolInfo[1].row) {
            return data.schoolInfo[1].row;
        }
        return [];
    }
    catch (error) {
        throw new Error(`Failed to search school: ${error.message}`);
    }
}
export async function getMeal(officeCode, schoolCode, date) {
    try {
        const response = await apiClient.get('/mealServiceDietInfo', {
            params: {
                ATPT_OFCDC_SC_CODE: officeCode,
                SD_SCHUL_CODE: schoolCode,
                MLSV_YMD: date,
            },
        });
        const data = response.data;
        if (data.RESULT && data.RESULT.CODE !== 'INFO-000') {
            throw new Error(data.RESULT.MESSAGE);
        }
        if (data.mealServiceDietInfo && data.mealServiceDietInfo[1] && data.mealServiceDietInfo[1].row) {
            return data.mealServiceDietInfo[1].row;
        }
        return [];
    }
    catch (error) {
        throw new Error(`Failed to get meal info: ${error.message}`);
    }
}
export async function getTimetable(officeCode, schoolCode, schoolType, grade, classNm, date) {
    try {
        let endpoint = '';
        if (schoolType.includes('초등')) {
            endpoint = '/elsTimetable';
        }
        else if (schoolType.includes('중학')) {
            endpoint = '/misTimetable';
        }
        else if (schoolType.includes('고등')) {
            endpoint = '/hisTimetable';
        }
        else if (schoolType.includes('특수')) {
            endpoint = '/spsTimetable';
        }
        else {
            throw new Error(`지원하지 않는 학교 종류입니다: ${schoolType}`);
        }
        const response = await apiClient.get(endpoint, {
            params: {
                ATPT_OFCDC_SC_CODE: officeCode,
                SD_SCHUL_CODE: schoolCode,
                GRADE: grade,
                CLASS_NM: classNm,
                ALL_TI_YMD: date,
            },
        });
        const data = response.data;
        if (data.RESULT && data.RESULT.CODE !== 'INFO-000') {
            throw new Error(data.RESULT.MESSAGE);
        }
        const rootKey = endpoint.substring(1);
        if (data[rootKey] && data[rootKey][1] && data[rootKey][1].row) {
            return data[rootKey][1].row;
        }
        return [];
    }
    catch (error) {
        throw new Error(`Failed to get timetable info: ${error.message}`);
    }
}
