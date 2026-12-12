const { execa } = require("execa");

describe("serving data on port 8081", () => {
  let server;

  before((done) => {
    server = execa("eleventy", ["--serve", "--port=8081"], {
      preferLocal: true,
      reject: false,
    });
    server.stderr.on("data", (data) => {
      if (/Server at http:\/\/localhost:8081/.test(data.toString())) {
        return done();
      }
    });
  });

  after(() => {
    server.kill();
  });

  describe("getting root document", () => {
    it("should be able to get root document from server", async () => {
      expect(await request.execute("http://localhost:8081").get("/")).to.have.status(
        200
      );
    });
  });
});
