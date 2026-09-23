import http from "./http";

export const createPoll = (data) => {
  return http.post("/polls", {
    title: data.question,
    options: data.options,
    targetLocation: data.location,
  });
};

export const getPolls = (params) => http.get("/polls", { params });

export const getPollById = (id) => http.get(`/polls/${id}`);

export const votePoll = (id, selectedOption) =>
  http.post(`/polls/${id}/vote`, { selectedOption });
