import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import job from "./config/cron.js";
import { sql } from "./config/db.js";
import rateLimiter from "./middleware/rateLimiter.js";
const app = express();

if (process.env.NODE_ENV === "production") job.start();

dotenv.config();
app.use(
  cors({
    origin: "*",
  }),
);

app.use(express.json());
app.use(rateLimiter);
const initDatabase = async () => {
  try {
    await sql`CREATE TABLE IF NOT EXISTS transactions(
     id SERIAL PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
   title VARCHAR(255) NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    category VARCHAR(255) NOT NULL,
     created_at DATE NOT NULL DEFAULT CURRENT_DATE
  );`;
    console.log("Database Initialized Successfully");
  } catch (error) {
    console.log("Error in connecting to Database", error);
    process.exit(1);
  }
};

app.get("/api/health", (req, res) => {
  return res.status(200).json({ status: "ok" });
});

app.get("/api/transactions/summary/:userId", async (req, res) => {
  try {
    const { userId } = req.params;
    const expense = "expense";
    const income = "income";
    if (userId) {
      const balanceResult =
        await sql`SELECT COALESCE(SUM(amount),0) as balance FROM transactions WHERE user_id = ${userId}`;
      const incomeResult =
        await sql`SELECT COALESCE(SUM(amount),0) as income FROM transactions WHERE user_id = ${userId} AND amount > 0`;
      const expenseResult =
        await sql`SELECT COALESCE(SUM(amount),0) as expense FROM transactions WHERE user_id = ${userId} AND amount < 0`;
      res.status(200).json({
        balance: balanceResult[0].balance,
        income: incomeResult[0].income,
        expense: expenseResult[0].expense,
      });
    }
  } catch (error) {
    console.log("Summary Error", error);
  }
});
app.post("/api/transactions", async (req, res) => {
  try {
    const { title, amount, user_id, category } = req.body;
    if (
      title == undefined ||
      amount == undefined ||
      user_id == undefined ||
      category == undefined
    ) {
      return res.status(400).json({ message: "All fields required" });
    }
    const savedtransactions =
      await sql`INSERT INTO transactions(user_id,title,amount,category) VALUES(${user_id},${title},${amount},${category}) RETURNING *`;
    if (savedtransactions) {
      res.status(200).json(savedtransactions);
    }
  } catch (error) {
    console.log("Error creating the transaction");
    res.status(500).json({ message: "Internal Server Error" });
  }
});

app.get("/api/transactions/:userId", async (req, res) => {
  const { userId } = req.params;
  try {
    const transaction =
      await sql`SELECT *  FROM  transactions WHERE user_id = ${userId} ORDER BY created_at DESC `;
    if (transaction !== null) {
      return res.status(200).json(transaction);
    }
  } catch (error) {
    console.log("Failed to Fetch Data", error);
  }
});

app.delete("/api/transactions/:id", async (req, res) => {
  const { id } = req.params;
  try {
    if (isNaN(parseInt(id))) {
      return res.status(400).json({ message: "Id is not a number" });
    }
    const deletedTrans =
      await sql`DELETE FROM transactions WHERE id = ${id} RETURNING *`;
    if (deletedTrans) {
      res.status(200).json(deletedTrans);
    }
  } catch (error) {
    console.log("Failed to Delete Data", error);
  }
});

initDatabase().then(() => {
  app.listen(process.env.PORT, () =>
    console.log(`Example app listening on port ${process.env.PORT}!`),
  );
});
