// --- DOM Elements ---
const navLinks = document.querySelectorAll('.nav-links a');
const pages = document.querySelectorAll('.home-page, .charts-page, .about-page');
const hamburger = document.getElementById('hamburger');
const navLinksContainer = document.getElementById('nav-links');
const themeToggle = document.getElementById('theme-toggle');

const bmiForm = document.getElementById('bmi-form');
const unitTabs = document.querySelectorAll('.unit-tabs .tab-btn');
const metricInputs = document.getElementById('metric-inputs');
const imperialInputs = document.getElementById('imperial-inputs');

// Result elements
const emptyResult = document.getElementById('empty-result');
const resultDisplay = document.getElementById('result-display');
const resultCard = document.getElementById('result-card');
const bmiValueEl = document.getElementById('bmi-value');
const bmiCategoryEl = document.getElementById('bmi-category');
const bmiProgress = document.getElementById('bmi-progress');
const suggestionTitle = document.getElementById('suggestion-title');
const suggestionText = document.getElementById('suggestion-text');

// History elements
const historyList = document.getElementById('history-list');
const clearHistoryBtn = document.getElementById('clear-history');

let currentUnit = 'metric';
let calculationTimeout = null;

// --- Architecture Flow Functions ---

// 1. Validate Inputs
function validateInputs() {
  const errorEl = document.getElementById('form-error');
  if(errorEl) errorEl.style.display = 'none';

  const ageStr = document.getElementById('age').value;
  const gender = document.getElementById('gender').value;
  const activityStr = document.getElementById('activity') ? document.getElementById('activity').value : '1.2';
  const activity = parseFloat(activityStr) || 1.2;

  if (!ageStr && !gender) return null; // initial state empty

  const age = parseInt(ageStr);
  if (isNaN(age) || age <= 0 || !gender) {
    if(errorEl) { errorEl.textContent = 'Please provide a valid age and gender.'; errorEl.style.display = 'block'; }
    return null;
  }

  if (currentUnit === 'metric') {
    const heightStr = document.getElementById('height-cm').value;
    const weightStr = document.getElementById('weight-kg').value;
    if (!heightStr && !weightStr) return null;

    const height = parseFloat(heightStr);
    const weight = parseFloat(weightStr);
    if (isNaN(height) || isNaN(weight) || height <= 0 || weight <= 0) {
      if(errorEl) { errorEl.textContent = 'Height and weight must be greater than 0.'; errorEl.style.display = 'block'; }
      return null;
    }
    return { unit: 'metric', height, weight, age, gender, activity };
  } else {
    const ftStr = document.getElementById('height-ft').value;
    const inStr = document.getElementById('height-in').value;
    const weightStr = document.getElementById('weight-lbs').value;
    if (!ftStr && !inStr && !weightStr) return null;

    const feet = parseFloat(ftStr) || 0;
    const inches = parseFloat(inStr) || 0;
    const weight = parseFloat(weightStr);
    
    if ((feet === 0 && inches === 0) || isNaN(weight) || weight <= 0) {
      if(errorEl) { errorEl.textContent = 'Please fill out height (ft/in) and valid weight.'; errorEl.style.display = 'block'; }
      return null;
    }
    return { unit: 'imperial', height: (feet * 12) + inches, weight, age, gender, activity };
  }
}

// 2. Calculate BMI
function calculateBMI() {
  const data = validateInputs();
  
  if (!data) {
    emptyResult.style.display = 'block';
    resultDisplay.style.display = 'none';
    return;
  }

  let bmi = 0;
  if (data.unit === 'metric') {
    bmi = data.weight / Math.pow(data.height / 100, 2);
  } else {
    bmi = (data.weight * 703) / Math.pow(data.height, 2);
  }
  
  bmi = parseFloat(bmi.toFixed(1));
  
  const classification = getCategory(bmi);
  
  updateUI(bmi, classification, data);
  updateProgressBar(bmi);
  drawBMIScale(bmi);
  updateIndicator(bmi);
  updateCategoryCards(bmi);
  
  updateAdvancedInsights(bmi, data);

  // Debounce history saving
  clearTimeout(calculationTimeout);
  calculationTimeout = setTimeout(() => {
    saveHistory(bmi, classification.category, data);
  }, 1500);
}

// 3. Update UI
function updateUI(bmi, classification, data) {
  emptyResult.style.display = 'none';
  resultDisplay.style.display = 'block';
  
  bmiValueEl.textContent = bmi;
  bmiCategoryEl.textContent = classification.category;
  
  // Dynamic color background
  resultCard.style.backgroundColor = `var(${classification.colorVar})`;
  
  // Specific suggestions
  suggestionTitle.textContent = `Tips for ${data.gender.charAt(0).toUpperCase() + data.gender.slice(1)}, Age ${data.age}`;
  suggestionText.textContent = getFitnessTips(classification.category);
}

// 4. Update Progress Bar
function updateProgressBar(bmi) {
  const minBmi = 15;
  const maxBmi = 40;
  
  let percentage = ((bmi - minBmi) / (maxBmi - minBmi)) * 100;
  percentage = Math.max(0, Math.min(percentage, 100));
  
  bmiProgress.style.width = `${percentage}%`;
}

// 5. Save & Render History
function saveHistory(bmi, category, data) {
  let history = JSON.parse(localStorage.getItem('bmiHistory')) || [];
  
  const entry = {
    bmi,
    category,
    data: data || null,
    date: new Date().toLocaleDateString() + ' ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
  
  if (history.length > 0 && history[0].bmi === bmi) return;

  history.unshift(entry);
  
  if (history.length > 10) {
    history = history.slice(0, 10);
  }
  
  localStorage.setItem('bmiHistory', JSON.stringify(history));
  renderHistory();
  if(history.length > 0) updateAdvancedInsights(parseFloat(history[0].bmi), history[0].data);
}

function renderHistory() {
  const history = JSON.parse(localStorage.getItem('bmiHistory')) || [];
  historyList.innerHTML = '';
  
  if (history.length === 0) {
    historyList.innerHTML = '<li style="text-align: center; color: var(--text-secondary); padding: 1rem;">No history available</li>';
    return;
  }
  
  history.forEach(item => {
    const li = document.createElement('li');
    li.className = 'history-item';
    
    let color = '';
    if (item.category.includes('Underweight')) color = '#ffcccb';
    else if (item.category.includes('Normal')) color = '#90ee90';
    else if (item.category.includes('Overweight')) color = '#ffd580';
    else color = '#ff8a65';

    li.innerHTML = `
      <div>
        <div class="hist-bmi">BMI: ${item.bmi}</div>
        <div class="hist-date">${item.date}</div>
      </div>
      <div class="hist-badge" style="background-color: ${color}; color: #333;">
        ${item.category}
      </div>
    `;
    historyList.appendChild(li);
  });
}

// --- Helpers & Logic ---
function getCategory(bmi) {
  if (bmi < 18.5) return { category: 'Underweight', colorVar: '--bmi-underweight' };
  if (bmi < 25) return { category: 'Normal Weight', colorVar: '--bmi-normal' };
  if (bmi < 30) return { category: 'Overweight', colorVar: '--bmi-overweight' };
  return { category: 'Obesity', colorVar: '--bmi-obese' };
}

function getFitnessTips(category) {
  switch(category) {
    case 'Underweight': return "Focus on nutrient-dense foods like nuts, avocados, and lean proteins. Incorporate strength training to build muscle mass.";
    case 'Normal Weight': return "Great job! Maintain your health with a balanced diet and 150 minutes of moderate aerobic activity per week.";
    case 'Overweight': return "Consider a slight caloric deficit. Focus on whole foods, fiber, and aim for consistent cardiovascular exercise such as brisk walking or cycling.";
    case 'Obesity': return "Start with low-impact exercises like swimming or walking to protect your joints. Consult a healthcare provider or nutritionist for a personalized plan.";
    default: return "Stay active and eat mindfully.";
  }
}

function drawBMIScale(bmi) {
  const canvas = document.getElementById('bmi-scale');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  
  canvas.width = canvas.parentElement.clientWidth;
  canvas.height = 120;
  
  const w = canvas.width;
  const h = canvas.height;
  
  ctx.clearRect(0, 0, w, h);
  
  const cx = w / 2;
  const cy = h - 10;
  const radius = Math.min(cx, cy) - 20;
  
  ctx.lineWidth = 15;
  ctx.lineCap = "round";
  
  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, 2 * Math.PI);
  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--border-color').trim();
  ctx.stroke();

  // Highlight arc
  const minBmi = 15;
  const maxBmi = 40;
  let clampedBmi = Math.max(minBmi, Math.min(bmi, maxBmi));
  let angle = Math.PI + ((clampedBmi - minBmi) / (maxBmi - minBmi)) * Math.PI;

  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, angle);
  
  let color = '#90ee90';
  if(bmi < 18.5) color = '#ffcccb';
  else if(bmi >= 25 && bmi < 30) color = '#ffd580';
  else if(bmi >= 30) color = '#ff8a65';
  
  ctx.strokeStyle = color;
  ctx.stroke();

  // Needle
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  const needleLen = radius - 10;
  ctx.lineTo(cx + Math.cos(angle) * needleLen, cy + Math.sin(angle) * needleLen);
  ctx.lineWidth = 4;
  ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--text-primary').trim();
  ctx.stroke();

  // Center pin
  ctx.beginPath();
  ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-primary').trim();
  ctx.fill();
}

function updateIndicator(bmi) {
  const indicator = document.getElementById("bmi-indicator");
  if (!indicator) return;
  let position = (bmi / 40) * 100;
  position = Math.max(2, Math.min(position, 98)); // prevent overflow
  indicator.style.left = position + "%";
}

function updateCategoryCards(bmi) {
  document.querySelectorAll('.bmi-cards .card').forEach(c => c.classList.remove('active'));
  let catClass = 'obese';
  if (bmi < 18.5) catClass = 'underweight';
  else if (bmi < 25) catClass = 'normal';
  else if (bmi < 30) catClass = 'overweight';
  
  const targetCard = document.querySelector(`.bmi-cards .card.${catClass}`);
  if (targetCard) targetCard.classList.add('active');
}

function calculateTDEE(data) {
  if (!data) return 2000;
  let weightKg = data.unit === 'metric' ? data.weight : data.weight * 0.453592;
  let heightCm = data.unit === 'metric' ? data.height : data.height * 2.54;
  
  let bmr = (10 * weightKg) + (6.25 * heightCm) - (5 * data.age);
  if (data.gender === 'male') bmr += 5;
  else bmr -= 161;
  
  const multiplier = data.activity || 1.2;
  return bmr * multiplier; 
}

function updateAdvancedInsights(bmi, data) {
  window.lastBmi = bmi;
  if (data) window.lastBmiData = data;
  let currentData = data || window.lastBmiData;

  // 1. Calorie Suggestion (Exact Real Data flow)
  let tdee = Math.round(calculateTDEE(currentData));
  let calories = `${tdee} kcal (Maintenance)`;
  if (bmi < 18.5) calories = `${tdee + 500} kcal (Surplus to gain)`;
  else if (bmi >= 25) calories = `${tdee - 500} kcal (Deficit to lose)`;
  
  const calorieEl = document.getElementById('calorie-suggestion');
  if (calorieEl) calorieEl.innerHTML = `<i class="fas fa-fire"></i> ${calories}`;

  // 2. Health Risk Indicator
  const riskEl = document.getElementById('risk-indicator');
  if (riskEl) {
    riskEl.className = 'risk-badge'; 
    if (bmi < 18.5) { riskEl.textContent = 'Moderate'; riskEl.classList.add('moderate'); }
    else if (bmi < 25) { riskEl.textContent = 'Low / Healthy'; riskEl.classList.add('low'); }
    else if (bmi < 30) { riskEl.textContent = 'Moderate'; riskEl.classList.add('moderate'); }
    else { riskEl.textContent = 'High Risk'; riskEl.classList.add('high'); }
  }

  // 3. Fitness Plan
  const fitnessEl = document.getElementById('fitness-plan');
  if (fitnessEl) {
    if (bmi < 18.5) fitnessEl.innerHTML = "Weight training 3-4x/week<br><span style='font-size:0.85rem;opacity:0.8;'>Focus on protein & compound lifts.</span>";
    else if (bmi < 25) fitnessEl.innerHTML = "Mix of cardio & strength 3-5x/week<br><span style='font-size:0.85rem;opacity:0.8;'>Optimal health maintenance.</span>";
    else fitnessEl.innerHTML = "Low-impact cardio & resistance<br><span style='font-size:0.85rem;opacity:0.8;'>Aim for consistent walking & caloric deficit.</span>";
  }

  // 4. Ideal Weight Range
  if (currentData) {
     const heightM = currentData.unit === 'metric' ? currentData.height / 100 : currentData.height * 0.0254;
     const minKg = 18.5 * (heightM * heightM);
     const maxKg = 24.9 * (heightM * heightM);
     const idealEl = document.getElementById('ideal-weight');
     if (idealEl) {
        if (currentData.unit === 'imperial') {
           idealEl.innerHTML = `<strong>${(minKg * 2.20462).toFixed(1)} lbs</strong> - <strong>${(maxKg * 2.20462).toFixed(1)} lbs</strong>`;
        } else {
           idealEl.innerHTML = `<strong>${minKg.toFixed(1)} kg</strong> - <strong>${maxKg.toFixed(1)} kg</strong>`;
        }
     }

     // 5. Body Fat Percentage Estimator
     const genderFactor = currentData.gender === 'male' ? 1 : 0;
     let bfp = (1.20 * bmi) + (0.23 * currentData.age) - (10.8 * genderFactor) - 5.4;
     const bfpEl = document.getElementById('bfp-indicator');
     if (bfpEl) {
        bfpEl.className = 'risk-badge';
        bfpEl.textContent = `${bfp.toFixed(1)}%`;
        
        let idealBfp = currentData.gender === 'male' ? 15 : 25;
        if (Math.abs(bfp - idealBfp) <= 5) bfpEl.classList.add('low');
        else if (Math.abs(bfp - idealBfp) <= 12) bfpEl.classList.add('moderate');
        else bfpEl.classList.add('high');
     }

     // 6. Macros Breakdown
     const macrosEl = document.getElementById('macros-plan');
     if (macrosEl) {
         let targetCalories = tdee;
         if (bmi < 18.5) targetCalories += 500;
         else if (bmi >= 25) targetCalories -= 500;
         
         const proteinGrams = Math.round((targetCalories * 0.30) / 4);
         const fatsGrams = Math.round((targetCalories * 0.25) / 9);
         const carbsGrams = Math.round((targetCalories * 0.45) / 4);

         macrosEl.innerHTML = `
           <div style="display:flex; justify-content:space-around; align-items:center; margin-top:10px; flex-wrap:wrap; gap:10px;">
             <div style="background:rgba(255,118,117,0.2); border:1px solid #ff7675; border-radius:10px; padding:10px; flex:1; text-align:center;">
               <strong style="color:#ff7675; font-size:1.2rem;">${proteinGrams}g</strong><br><span style="font-size:0.8rem;">Protein</span>
             </div>
             <div style="background:rgba(85,239,196,0.2); border:1px solid #55efc4; border-radius:10px; padding:10px; flex:1; text-align:center;">
               <strong style="color:#55efc4; font-size:1.2rem;">${fatsGrams}g</strong><br><span style="font-size:0.8rem;">Fats</span>
             </div>
             <div style="background:rgba(116,185,255,0.2); border:1px solid #74b9ff; border-radius:10px; padding:10px; flex:1; text-align:center;">
               <strong style="color:#74b9ff; font-size:1.2rem;">${carbsGrams}g</strong><br><span style="font-size:0.8rem;">Carbs</span>
             </div>
           </div>
         `;
     }
  }
  
  // Re-trigger goal tracker calculation if target is filled out
  calculateGoalDiff(bmi, currentData);
}

function initGoalTracker() {
  const targetInput = document.getElementById('target-bmi');
  const targetBtn = document.getElementById('target-btn');
  
  const handleTracker = () => {
    let bmi = window.lastBmi;
    let payload = window.lastBmiData;
      
    if (!bmi) {
      const history = JSON.parse(localStorage.getItem('bmiHistory')) || [];
      if (history.length > 0) {
        bmi = parseFloat(history[0].bmi);
        payload = history[0].data;
      }
    }
      
    if (bmi) {
      calculateGoalDiff(bmi, payload);
    } else {
      const goalEl = document.getElementById('goal-result');
      if (goalEl) {
        const target = parseFloat(targetInput.value);
        if (!isNaN(target) && target > 0) {
          goalEl.innerHTML = `<span style="color:#ff7675;">Please calculate your BMI on the Home tab first!</span>`;
        } else {
          goalEl.innerHTML = "Enter Target BMI above to calculate.";
        }
      }
    }
  };

  if (targetInput) {
    targetInput.addEventListener('input', handleTracker);
    targetInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleTracker();
    });
  }
  if (targetBtn) {
    targetBtn.addEventListener('click', handleTracker);
  }
}

function calculateGoalDiff(currentBmi, data) {
  const targetInput = document.getElementById('target-bmi');
  const goalEl = document.getElementById('goal-result');
  if (!targetInput || !goalEl) return;
  
  const target = parseFloat(targetInput.value);
  if (isNaN(target) || target <= 0) {
    goalEl.innerHTML = "Enter Target BMI above to calculate.";
    return;
  }

  if (!data) {
    // Fallback to simple BMI math if no true data obj saved in old local storage items
    const diff = (currentBmi - target).toFixed(1);
    if (diff > 0) goalEl.innerHTML = `You are <strong style="color:var(--bmi-obese)">+${diff}</strong> points above your target.`;
    else if (diff < 0) goalEl.innerHTML = `You are <strong style="color:var(--secondary)">${diff}</strong> points below your target.`;
    else goalEl.innerHTML = `<strong style="color:var(--bmi-normal)">You've hit your exact target! 🎉</strong>`;
    return;
  }
  
  // Exact Real Data math (Calculating true weight difference requirement)
  let heightM, weightUnitStr;
  if (data.unit === 'metric') {
    heightM = data.height / 100;
    weightUnitStr = 'kg';
  } else {
    heightM = data.height * 0.0254; // inches to meters
    weightUnitStr = 'lbs';
  }
  
  const targetWeightKg = target * (heightM * heightM);
  let currentWeightKg = data.unit === 'metric' ? data.weight : data.weight * 0.453592;
  
  let diffKg = currentWeightKg - targetWeightKg;
  let displayDiff = data.unit === 'imperial' ? diffKg * 2.20462 : diffKg;
  
  displayDiff = Math.abs(displayDiff).toFixed(1);

  if (diffKg > 0.1) {
    goalEl.innerHTML = `You need to lose <strong style="color:var(--bmi-obese)">${displayDiff} ${weightUnitStr}</strong> to reach BMI ${target}.`;
  } else if (diffKg < -0.1) {
    goalEl.innerHTML = `You need to gain <strong style="color:var(--secondary)">${displayDiff} ${weightUnitStr}</strong> to reach BMI ${target}.`;
  } else {
    goalEl.innerHTML = `<strong style="color:var(--bmi-normal)">You are practically at your target weight! 🎉</strong>`;
  }
}

// --- Events ---
bmiForm.addEventListener('input', calculateBMI);

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  themeToggle.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
  
  const data = validateInputs();
  if (data) {
    let bmi;
    if (data.unit === 'metric') bmi = data.weight / Math.pow(data.height / 100, 2);
    else bmi = (data.weight * 703) / Math.pow(data.height, 2);
    drawBMIScale(parseFloat(bmi.toFixed(1)));
  }
});

unitTabs.forEach(btn => {
  btn.addEventListener('click', (e) => {
    unitTabs.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    currentUnit = btn.getAttribute('data-unit');
    
    if (currentUnit === 'metric') {
      metricInputs.style.display = 'block';
      imperialInputs.style.display = 'none';
      document.getElementById('height-cm').value = '';
      document.getElementById('weight-kg').value = '';
    } else {
      metricInputs.style.display = 'none';
      imperialInputs.style.display = 'block';
      document.getElementById('height-ft').value = '';
      document.getElementById('height-in').value = '';
      document.getElementById('weight-lbs').value = '';
    }
    calculateBMI();
  });
});

navLinks.forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    navLinks.forEach((lnk) => lnk.classList.remove('active'));
    link.classList.add('active');
    
    const targetPage = link.getAttribute('data-page');
    document.querySelectorAll('.home-page, .charts-page, .about-page').forEach(page => {
      page.style.display = 'none';
    });
    
    document.getElementById(`${targetPage}-page`).style.display = 'block';
    
    if (navLinksContainer.classList.contains('active')) {
      navLinksContainer.classList.remove('active');
    }
  });
});

hamburger?.addEventListener('click', () => {
  navLinksContainer.classList.toggle('active');
});

clearHistoryBtn.addEventListener('click', () => {
  localStorage.removeItem('bmiHistory');
  renderHistory();
});

document.addEventListener('DOMContentLoaded', () => {
  renderHistory();
  initGoalTracker();
  
  // Init charts with latest history value if available
  const history = JSON.parse(localStorage.getItem('bmiHistory')) || [];
  if (history.length > 0) {
     const latestBmi = parseFloat(history[0].bmi);
     updateIndicator(latestBmi);
     updateCategoryCards(latestBmi);
     updateAdvancedInsights(latestBmi, history[0].data);
  }

  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.body.classList.add('dark');
    themeToggle.textContent = '☀️';
  }
});

window.addEventListener('resize', () => {
  const data = validateInputs();
  if (data) {
    let bmi;
    if (data.unit === 'metric') bmi = data.weight / Math.pow(data.height / 100, 2);
    else bmi = (data.weight * 703) / Math.pow(data.height, 2);
    drawBMIScale(parseFloat(bmi.toFixed(1)));
  }
});
