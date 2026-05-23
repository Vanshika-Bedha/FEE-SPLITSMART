// script.js

// Welcome Alert
function welcome() {
  alert("Welcome to Stacked Study Planner!");
}

// --------------------
// LOCAL STORAGE SETUP
// --------------------

// Save planner tasks
function saveTasks() {
  let tasks = [];
  
  document.querySelectorAll("#tasks li").forEach((li) => {
    let checkbox = li.querySelector("input");
    let text = li.querySelector("span").innerText;

    tasks.push({
      text: text,
      checked: checkbox.checked
    });
  });

  localStorage.setItem("plannerTasks", JSON.stringify(tasks));
}

// Load planner tasks
function loadTasks() {
  let savedTasks =
    JSON.parse(localStorage.getItem("plannerTasks")) || [];

  savedTasks.forEach((task) => {
    createTask(task.text, task.checked);
  });
}

// Create task function
function createTask(taskText, checked = false) {

  let li = document.createElement("li");

  li.innerHTML = `
    <input type="checkbox" ${checked ? "checked" : ""}>
    <span>${taskText}</span>
  `;

  let checkbox = li.querySelector("input");

  checkbox.addEventListener("change", () => {
    saveTasks();
    updateProgress();
  });

  document.getElementById("tasks").appendChild(li);

  updateProgress();
}

// Add task
function addTask() {

  let input = document.getElementById("taskInput");

  let task = input.value.trim();

  if (task === "") {
    alert("Enter a task");
    return;
  }

  createTask(task);

  saveTasks();

  input.value = "";
}

// --------------------
// CONTACT FORM
// --------------------

function send() {
  alert("Message Sent Successfully!");
}

// --------------------
// PROGRESS CIRCLE
// --------------------

function updateProgress() {

  let tasks = document.querySelectorAll("#tasks li");

  let checked =
    document.querySelectorAll("#tasks input:checked");

  let percent = 0;

  if (tasks.length > 0) {
    percent = Math.round(
      (checked.length / tasks.length) * 100
    );
  }

  let percentText =
    document.getElementById("percent");

  let circle =
    document.getElementById("circle");

  if (percentText && circle) {

    percentText.innerText = percent + "%";

    circle.style.background =
      `conic-gradient(#b7ff4a ${percent}%, #eee 0%)`;
  }
}

// --------------------
// LOAD SAVED DATA
// --------------------

window.onload = function () {
  loadTasks();
  updateProgress();
};