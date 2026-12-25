import { LoveLetterApp } from "./app.js";

const app = new LoveLetterApp();
app.start().catch((err) => {
  console.error(err);
  document.body.textContent = "The letter could not be opened.";
});
