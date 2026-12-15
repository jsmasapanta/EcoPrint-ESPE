const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Página que se deja abierta en la tablet del punto verde. Añade ?demo=1 para ver el texto del QR. */
export function kioskHtml(name: string, location: string, key: string) {
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Punto verde · EcoPrint ESPE</title>
<style>
  :root { --green:#1f8a4c; --teal:#14b8a6; --ink:#0f2e22; }
  * { box-sizing:border-box; }
  body { margin:0; min-height:100vh; display:flex; flex-direction:column; align-items:center; justify-content:center;
         font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif; color:var(--ink);
         background:linear-gradient(160deg,#e8f7ee,#e0f7f5); padding:16px; text-align:center; }
  h1 { margin:0 0 4px; font-size:clamp(22px,4vw,34px); color:var(--green); }
  .loc { margin:0 0 20px; opacity:.75; }
  .card { background:#fff; border-radius:24px; padding:20px; box-shadow:0 10px 30px rgba(15,46,34,.12); }
  img { width:min(80vw,420px); height:auto; display:block; }
  .steps { margin-top:20px; font-size:18px; line-height:1.6; }
  .bar { height:6px; background:#d6efe3; border-radius:3px; margin-top:14px; overflow:hidden; }
  .bar > div { height:100%; background:linear-gradient(90deg,var(--green),var(--teal)); transition:width 1s linear; }
  .status { margin-top:10px; font-size:14px; opacity:.7; }
  #demo { margin-top:14px; max-width:min(90vw,520px); word-break:break-all; font:12px monospace; display:none; }
  button { margin-top:6px; border:0; background:var(--green); color:#fff; padding:8px 14px; border-radius:8px; cursor:pointer; }
</style>
</head>
<body>
  <img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAGAAAABgCAYAAADimHc4AAAPzUlEQVR42u2da5Ac1XXHf+fe7p6d2ZceIIRAXhASQhKmJBuMkWUEjlApjhEgvGBDIrtI4pRTNqlUiocJ8bC87OCYPHDiF5iyo0BgKybCvMHA2oKyjTEPWzIBmbBCIMkS2vfuTHffe/JhZtcyFvECYnpW2lvVX3anp3vO/95z/vecc88Rxj+E4nJLR1c6+ofDi2cdG3o9RdUvVWURyizQViBk/xwJIn3Aq2JkE8LjJuDRFz+//udjnyguD7iiyyHo+IQ6ntHebunsdABzP9d+sIuSc73354rneAltA4B6j3oFr+zXwwhiBDEGAJ+4shiexNjbDPznix13/Pr1Mns7AAi3txvO6XRzLlnR6qLGvwb9tInCGTiPT1Lw6hEUFUGQcYM6cYeiKKKKIhgxEgaINfg43YXwNY3T67d88e6eKgge3ng1yP/zGKn+V9v+bvVZIvIlCYOjtJzgnaaCGkQOBIGPAxBVRbyxEkguRGP3kvf+4i3X3NlZUUsYOvB7u9nu9SuLRcOpXUp7u21bM/efTWivR3WaL6cpiohgJ4W/xyQWEREMHvWJc2JkmgmD9inL5s846pjGB7ddv81RLBq6uvT3r4Bi0dDR4ecWV7UkPuo0uXClHyq76oPMpLzHsybUA2oac1bL6cNqOLu7Y33vqGzfGIDKUtH5F61uKue4X3LhSW64nIhIOCnVt4KDJrYQhb6cPoGVld0d6/soInuqI/kdgwu0PV26z+SjFZPC3ycoJKYQhVpOH50+e+bKJx/q8XsaZrMHf7Wc0+nanhr5J1uIVvhJ4e8jCyGhH44TaQhP2dW97QY6O93oRP/NCqhy1iMuXb1a8sF6X0pShGDiWsXfrG3VuuFKqcmHgSvFH91y7V3/xe3tlnM6nUURNrYz/8OtTWmsdyO04L1UWc5E2h9hTGVhOwXnpPozwJp64GtjM+HkKR9acFPfzneXebQLC8sDOr7tmk48+jKTj1ZrOXWI2AkjeFOZ5cOxMBIbjEAhp7QUPPlIUWC4bPAqBDZTVSR4dSYftfqS076rv/EQLA8EkMOL7VNtWtosIlPUKWNbsLpWrZVJPVgSciEcd2SZE44uMW9WwtQmNyb8oZKhZ8Dw7e+38MstEblIs1RLihHwOhBqw9zNX+jcGQBq0vLHTUM01Q/HE0L3G4HUQykWli0q0b5skPmHx4SBUk6EKFCSVEid0NSQMu8wZf2PPamHBsnULghOU1OIWpJy+Y+Bf6xoR9Xz1XlFVCaC8ONUCAxcdHYvxfN2M//wmJFY2D1gyUfKY5vy3PF4E2GgpE7Y0WN5aUdAGNSBURYVTb2ieh7FojHv+tzqBcB7NUkF6lv3i0CSCoWc56q1r/HhE4YYGBFGYkEVDm51PPxMngefKrDs2BHiVGiIlO5fB2zfHRAFWgesSKwmqaAsPsL99N0G9A9sFESoOup+TwMiymXn9nDckWV2Dxhs1QhPb/bc+aNGNmzMc9HZPcxodcSpEAbKho15yqlg6mZ9qzNREChmhTGGpROF7QyVDJ88bYATji7RO2gIbCX8MK3Z8x+PNrNpS8TFH+3BGmW4JBQiz8s7Ax59Nk8h5/G+nlyooMoHjCqL1HvQ+uX9RmCkLCxqK3P6iYP0DVVmPkBro+fG+1rY2Wf5mzU9JE5IXIUi5UJl3cMt9AxaQgtaN9IXg/MACwyis9TXOfUUcF4486QhcqHifGVFFHKeG+6cggKfPb23wvc9eA/Tmjx3/aSRh57O01zw1d9bPw5s9QrKrAAvrYhSr759EYgTYfZBCe+dW2aoZMiFijXw5e9O5V0zUs47ZYCeQVO1ETC9xfPw03n+7e5WCjlFPXVp0ASag3rn/UagnAgLZsc0FzwjZSFODTfc2criOWXOOGmIXX0WY5RCrgLMbV1N3PRAK8YoInXkD9rL/AomhkcXFrwrJR8Z4sTwzftaWbawzKrjR+gbCpjeoqgKz7+S45ZHmvnBxhyFnKt34QPU/65XFcIA+oZTNm8fBOD0k/qZ0ep47hVL75Dh+VdCfvRcnieejyjFMQe3gkiIav1naNQ/AAjWxDz85FGE5TOY1uJpalBefkkYKhl2Dxj6hw1zmuHYpR4R5bFf/YKtPTuIgvoHIZgAEW/KacKXzv4Mp84/flz3bNj8NGu+fjG5IEKZBOBtJ+GENmBqoRmvDq8eK2ZMrHtOcK+KEcPUxmYiG9a98CcEAKMgpN5hxI4lZ8heotqiHiOG1LkJIfzfjglPAFX0ZmIfE2WYCRXn3Q+HmSgz372J7ayvfnYCBPbqGwBBxoTZ3NA47vsaowKKVvOGZRKAt+6CFvpGBrnmjL/kmJlH4KtG9o3dFgavnnkzZnP16k/TNzKIMZMAvDV6Ziy7Bnu5dNUnuWDp6t8r/NeDcMHS1Vy66pPsGuwlMHYSgDczQhuwc7CHTy07i0tWriX17k3lBYsYUu+4ZOVaPrXsLHYO9hDaYBKA8Qu/lzWLT+W6NRfifGXjJW+SMVkxOO+5bs2FrFl8KjsHe+sShLoCILCW3UP9nDx3MV8979KqSnlrSXoigqne99XzLuXkuYvZPdRPYO0kAG+k8/tHhlh46JHc/IkiDWGuchLobWyqRARFaQhz3PyJIgsPPZL+kaG6sgl1AYA1hqG4xMyW6ay74EqmN7bixml0x2OUnXqmN7ay7oIrmdkynaG4hDVmEoBRAcVpQj7Mse6CK2mbduiY3t9nAFftQdu0Q1l3wZXkwxxxmuwTgCc0ACJC6lNS77l57ec57rB5pN69I7PTmgozOu6wedy89vOk3pP6NHO/UeZTIHWOr3zsIpYf/R5S795R/RwYS+ody49+D1/52EWkzh24K8AaS+/IAOefuIqzl3yIxKU1MY6BsSQu5ewlH+L8E1fROzKAzdAomyy9m6paDbRoTVVBJVW/8mytpIccuAGZ1I1mL2jNgigVektdqKAge4ebQRCs2Jp5LkefZeqAimYOgPOO1DkSn9Zsg5R6R2gCnM9+BUjbZadrhgeZyQURDVFU8/QREaEUx5TTOFMqmtkKsGLoj4c4bcGJnHv8aRX+X6ONkVNPYCy3/fRB1j/bRUuu8U1F3PYLAESEOE2Yd8hsTltwYibv8LOXnyNOE6RBMstdD7LeCZeSMolL3/FN2OttQGAspaSc+U44yDrfJ7IhoQ1q6qsffVY9JG8FWQo/MJZfD/Tw3PaX3jEf0N6Zlx97dmBspiBkyoJGMx+MkUxYkPd64K4Aayw9w/382QfO4MJTzyWpMQsKjeVfHrmNGx9bz9RCS2Z7giBLX5BTz5RCM4dPPSSTd5hSaMapP3B9QQIkLsmMBSUuyTxtK8i4pBf5sCEzFpQPGzI/wJEZAF6VXBjxzNYXuPWJ+3He18w55r3HGsMzW18gF0b4DEHIEABPPsjx5JZf8tz2l2rORgRhKB4hH+TG8k8PKAACY9k11MufLzuTyz/8pzj1NWVBVgxX33MT//DQOg5qnEKaEQsy9XD65bcretWuelg9nKLJPB7gtXL8KPUOpXYsSLGZ6v66YUGFqIHA2Jpmq40+qxAdwCzIqacxl+f+jT9iW9+uSmC+RqxcUYwIz27dTGMun1ksIPMVYMQwFI+wve+1ymmWGrmGtXqcdSgeyTw7LtOI2O7SEGctPoWLV67N5B2ue+A7XHPvtzi4aSqpugM3IOO8nwzIZOkQkuoZgFoJY+xZwiQLimyIESGqoS8o2jMiljELyiwgIwipdxzUNIVDWqbWvK6PCOzo7xk7xJfVpizIshRZ6lMOnzqDpXOOy4QFPf7is2zv30VobWaFnYIsKehwXOLkeUu46LQ/yeQdvvTgv/ODF35GY5THH6gsaDgu1Twg47zDGstwPHKgs6BKmnglIGNrVpIjsJXkXFsHh/UClMwqpgsQpwmlpFxNS6ltcm6SplnXklBp+9uP7ELM9KprUGpdvjc0NpPabiJCXI1HZwJC5VBEf4DKNrEyXV0NvWFVIzxQHmbVwvfzifd/BKeuZn6ZStkzy7qf3Mvdv9hAc66xtlExRcWKeOe3BcBGMeZYlUrrjFpOgAr1NKxY8L5M1v+tP30A7z0iNQ4IiXqssTj/y0CRx4Fza/3jvfc0RXke/9UzbO3ZwcyWg6puYvOOz34Bdg728sMXnqIxV8Bn0AG20unJPGbU6Pd9nCa1btyjQGADdg/1c8Mjt4/VcDAiWGPekWu0dkRgA/710c6xKiq13wWL9bFLRXnI9nc9v6v14fl/ZKLgMJzzUDsHuaqSj3L85KWNzGydzpLZ8xERnPd49XjVfXapVs6jWWO49Yn7uebeb9GSb6x9RoSqlygA55/pjpZcbemA1g8eXTBR+IeaeI/UPlAf2oB7fr6BoXiERbPm0JQrYMTs40vYNdjLlx9ax5X33EQ+asiIgoozDaH1Lr2+76pvPiYAs649c3ow6DaLkdZqR2ypeWE+gd7hAWZPO4QPzl3CMYe00RDm9sn3l5Iy/7Ojmw2bn6Z793amFJpBM8mK0KrFHzSeef/7he/tEIrLAzq60rbLTr/K5KPLs2xlZY2lnMYMxyW899XT3PviRHhF/RSiBnJBlN3pSCU1hSjwI8l13dfeeQnF5YGgCFcUZU5pU7MLyhvFyCxNnWbVO3i00NK+Vg+VKoqanf9f1UtgUa87XZBbuJXOXq5ADYKyaZO8+PedfSifldAKSGZpAqo6FqLcl5fzPtvgi4iT0BrB/9XWjs7dLGoXBK1wv02blNvbbd+Fd2xqef+cmbYx9z7NgJqyPzd2bsyFfiS+qfvau75AcXnAZ+5xv9vQub3dvHfFVPNa97YHJB+e4ofjhMmewm+/oXM+Cn2cbgj74hWbtzene2/oDMrCTn3yL76RamjO8uX0CVOIQlVNJqX41me+yUehJu6pJDVnbr7hvjILO3VPavHbhrYDT7Eo3R3re7GyUsvukaAxF6Lqqo3qJ8c4DS5KahtzoY/TH8aJnPbqF//7NYpFs2c/eWAv2bBdXUqxaPo6vj5y1DFNtwznmg42ufB9FReSplKhJzIp5TfmECaw1uQC4+P0xrAv/nj39XcNVITf4cdfFb7IGFpHXH7mOWr0OhMGbb6coE5TQU1WVLUeZ7wiXowEpiHEx+lWlEu6r15/y+tl+Tt7nzf80i60apht79e++4vmU9q+Y1LrBVlk82FjtewUoK7q4R6l7vv76qhsoEWrhlSMRIGYXGjw2qNeb4iNW7v1qu/9mPZ2y6ZNo7J8G30R2tstnZ0OoK3YPhNfPg+Vc1D/HhMGYaU/qKfSnk/3b/GLIKbSqF4An7gEI08JdDqjt7zcceerANzebjmn0+27xhSKcMVyS0dXOvqntstXL0E4FWWpqi4EZonSsh+vAgUGRORVDJtU5HEV88iWjjt+9hvVvTzgii6HjM+J8n+4peUnW9J0uQAAAABJRU5ErkJggg==" alt="EcoPrint ESPE" width="56" height="56" style="border-radius:14px">
  <h1>${esc(name)}</h1>
  <p class="loc">${esc(location)}</p>
  <div class="card">
    <img id="qr" alt="Código QR para registrar tu botella">
    <div class="bar"><div id="bar" style="width:100%"></div></div>
    <div class="status" id="status">Cargando…</div>
  </div>
  <div class="steps">1. Deposita tu botella &nbsp;·&nbsp; 2. Escanea con la app EcoPrint &nbsp;·&nbsp; 3. ¡Gana puntos!</div>
  <div id="demo"><div id="token"></div><button onclick="navigator.clipboard.writeText(cur.token)">Copiar código</button></div>
<script>
  const KEY = ${JSON.stringify(key)};
  const demo = new URLSearchParams(location.search).has('demo');
  let cur = null;
  async function tick() {
    try {
      const q = cur ? '?prev=' + encodeURIComponent(cur.nonce) + '&exp=' + cur.exp : '';
      const r = await fetch('/kiosk/' + KEY + '/qr' + q);
      if (!r.ok) throw new Error(r.status);
      const d = await r.json();
      if (!d.unchanged) {
        cur = d;
        document.getElementById('qr').src = d.image;
        document.getElementById('token').textContent = d.token;
        document.getElementById('demo').style.display = demo ? 'block' : 'none';
      }
      const left = Math.max(0, cur.exp - 15 - Date.now() / 1000);
      document.getElementById('bar').style.width = Math.min(100, left / cur.refreshSeconds * 100) + '%';
      document.getElementById('status').textContent = 'El código cambia automáticamente · un uso por código';
    } catch (e) {
      document.getElementById('status').textContent = 'Sin conexión, reintentando…';
    }
  }
  tick();
  setInterval(tick, 2000);
</script>
</body>
</html>`;
}
