// Firebase config

const firebaseConfig = {
    apiKey: "AIzaSyD8pAjHZsDN01ERAgpwr5ye-7S3M23tg34",
    authDomain: "ai-mock-interview-b7040.firebaseapp.com",
    projectId: "ai-mock-interview-b7040"
}

firebase.initializeApp(firebaseConfig)

const auth = firebase.auth()

// SIGNUP
function signup(){

const email=document.getElementById("email").value
const password=document.getElementById("password").value

auth.createUserWithEmailAndPassword(email,password)
.then(()=>{
alert("Account created")
})
.catch(err=>alert(err.message))

}

// LOGIN
function login(){

const email=document.getElementById("email").value
const password=document.getElementById("password").value

auth.signInWithEmailAndPassword(email,password)
.then(()=>{
window.location="interview.html"
})
.catch(err=>alert(err.message))

}


// INTERVIEW LOGIC

let interviewType=""
let question=""

function startInterview(type){

interviewType=type

fetch("/question/"+type)
.then(res=>res.json())
.then(data=>{

question=data.question
document.getElementById("questionBox").innerText=data.question

})

}

function submitAnswer(){

let answer=document.getElementById("answer").value

fetch("/evaluate",{

method:"POST",

headers:{
"Content-Type":"application/json"
},

body:JSON.stringify({

question:question,
answer:answer,
type:interviewType

})

})
.then(res=>res.json())
.then(data=>{

localStorage.setItem("result",JSON.stringify(data))
window.location="result.html"

})

}