import express from "express";
import bodyParser from "body-parser";
import dotenv from "dotenv";
import cors from "cors";
import publicRouter from "./routes/public/public.routes.js";
import adminRoutes from "./routes/admin/admin.routes.js";

dotenv.config();
const app = express();

const CorsOptions = {
  origin: '*',
  credentials: true,
};

app.use(cors(CorsOptions));

app.use(bodyParser.urlencoded({
  parameterLimit: 100000,
  limit: '500mb',
  extended: true,
}));

app.use(bodyParser.json({ limit: '500mb', type: 'application/json'}));
// app.use(bodyParser.json({limit: '500mb'}));

app.use("/api",publicRouter);
app.use("/admin",adminRoutes);

export default app;