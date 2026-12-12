require("chai/register-expect");
const chai = require("chai");
const { default: chaiHttp, request } = require("chai-http");

chai.use(chaiHttp);
global.request = request;
