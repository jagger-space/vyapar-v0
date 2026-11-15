import fastifyPlugin from "fastify-plugin";

const requestIdPlugin = async (fastify) => {
  fastify.addHook("onRequest", async (request, reply) => {
    reply.header("x-request-id", request.id);
    request.log.info({ requestId: request.id }, "Request received");
  });
};

export default fastifyPlugin(requestIdPlugin, {
  name: "request-id-header",
});
