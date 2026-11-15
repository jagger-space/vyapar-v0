import { ZodError } from "zod";

export const httpError = (status, code, message, details = {}) => {
  const error = new Error(message);
  error.statusCode = status;
  error.errorCode = code;
  error.details = details;
  error.isHttpError = true;
  return error;
};

export const errorHandler = (error, request, reply) => {
  if (error.isHttpError) {
    return reply.status(error.statusCode).send({
      error: {
        code: error.errorCode,
        message: error.message,
        ...error.details,
      },
    });
  }

  if (error instanceof ZodError) {
    return reply.status(400).send({
      error: {
        code: "INVALID_REQUEST",
        message: error.issues[0]?.message ?? "Invalid request data",
      },
    });
  }

  if (error.statusCode && error.statusCode < 500) {
    return reply.status(error.statusCode).send({
      error: {
        code: error.code ?? "BAD_REQUEST",
        message: error.message,
      },
    });
  }

  request.log.error({ err: error }, "Unhandled request error");
  return reply.status(500).send({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred",
    },
  });
};
