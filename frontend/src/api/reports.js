import http from "./http";

export const getReportsApi = (filters) => {
  return http.get("/reports", { params: filters });
};

export const exportReportsCsvApi = (filters) => {
  return http.get("/reports/export", {
    params: { ...filters, format: "csv" },
    responseType: "blob",
  });
};
