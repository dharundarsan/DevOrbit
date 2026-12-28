import { LinearProgress, Slider, Box, Checkbox, FormLabel, Button as MuiButton, Chip as MuiChip, Icon as MuiIcon, Paper, ToggleButton, ToggleButtonGroup, Typography, FormControlLabel, TextField } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useRef, useState } from 'react';
import { api, useApp } from './ui.jsx';
import { decisionDestination, decisionTasks, localDecision } from '../shared/intelligence.js';
import './intelligence.css';
export function Intelligence() {
  const {
    config,
    user
  } = useApp();
  const [tab, setTab] = useState('Workspace');
  const [task, setTask] = useState('navigation');
  const [text, setText] = useState(decisionTasks.navigation.example);
  const [live, setLive] = useState(false);
  const [outage, setOutage] = useState(false);
  const [threshold, setThreshold] = useState(80);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [pending, setPending] = useState(false);
  const running = useRef(false);
  const definition = decisionTasks[task];
  const canLive = Boolean(config.intelligence && user);
  function selectTask(next) {
    setTask(next);
    setText(decisionTasks[next].example);
    setResult(null);
  }
  async function run(event) {
    event.preventDefault();
    if (running.current) return;
    running.current = true;
    setPending(true);
    setResult(null);
    const started = performance.now();
    let answer;
    let notice = '';
    try {
      if (live && canLive && !outage) {
        try {
          answer = await api('/intelligence/decide', {
            method: 'POST',
            data: {
              task,
              text,
              consent: true
            }
          });
        } catch {
          notice = 'Live decision unavailable. Showing a local rule match; no model confidence is available.';
        }
      }
      if (!answer) {
        answer = localDecision(task, text);
        if (outage) notice = 'Provider outage simulated. This request stayed on your device.';
      }
      const next = {
        ...answer,
        task,
        text,
        notice,
        milliseconds: Math.round(performance.now() - started),
        id: Date.now()
      };
      setResult(next);
      setHistory(previous => [next, ...previous].slice(0, 12));
    } finally {
      running.current = false;
      setPending(false);
    }
  }
  const review = result && (result.choice === 'unknown' || result.confidence !== null && result.confidence * 100 < threshold || result.matches?.length > 1);
  const destination = result && decisionDestination(result.task, result.choice);
  return <Box className="oi-page">
    <> <Box component="header" className="page-heading"><Box><Typography component="div" variant="inherit" className="eyebrow">{"YOUR WORKSPACE, CONNECTED"}</Typography><Typography component="h1" variant="inherit">{"Orbit Intelligence"}</Typography><Typography component="p" variant="inherit">{"A little less searching. A little more learning."}</Typography></Box>{<MuiChip size="small" className={" " + (canLive && live && !outage ? 'green' : 'violet')} label={<> <Box component="span" className="oi-dot" />{canLive && live && !outage ? 'Clef ready' : 'Local mode'}</>} />}</Box></>
    <Box className="oi-hero"><Box><Box className="oi-kicker"><MuiIcon aria-hidden="true" sx={{
            fontSize: 14
          }}>{'auto_awesome'}</MuiIcon> INTELLIGENCE THAT FITS YOUR ORBIT</Box><Typography component="h2" variant="inherit">Your next step.<br /><Box component="span">A little clearer.</Box></Typography><Typography component="p" variant="inherit">Find your next learning destination, choose the right help, and connect your ideas. You stay in control of every decision.</Typography><MuiButton variant="contained" href="#orbit-input">Try Orbit Command <MuiIcon aria-hidden="true" sx={{
            fontSize: 15
          }}>{'arrow_forward'}</MuiIcon></MuiButton></Box><Box className="oi-orbit" aria-hidden="true"><Box component="i" /><Box component="i" /><Box component="i" /><Box component="span" className="oi-satellite one"><MuiIcon aria-hidden="true" sx={{
            fontSize: 21
          }}>{'explore'}</MuiIcon></Box><Box component="span" className="oi-satellite two"><MuiIcon aria-hidden="true" sx={{
            fontSize: 21
          }}>{'layers'}</MuiIcon></Box><Box component="span" className="oi-satellite three"><MuiIcon aria-hidden="true" sx={{
            fontSize: 21
          }}>{'bolt'}</MuiIcon></Box><Box className="oi-core"><MuiIcon aria-hidden="true" sx={{
            fontSize: 43
          }}>{'psychology'}</MuiIcon></Box><Typography component="small" variant="inherit">CONTEXT → DECISION → NEXT STEP</Typography></Box></Box>
    <Box className="oi-toolbar"><ToggleButtonGroup exclusive aria-label="Intelligence view" value={tab} onChange={(_, next) => {
        if (next !== null) setTab(next);
      }} sx={{
        display: "flex",
        maxWidth: "100%",
        overflowX: "auto",
        mb: 2
      }}>{['Workspace', 'Decision Lab'].map(item => {
          const [key, label] = Array.isArray(item) ? item : [item, item];
          return <ToggleButton key={key} value={key} className={key === tab ? " selected" : ""}>{label}</ToggleButton>;
        })}</ToggleButtonGroup><Box component="span" sx={{
        color: "text.secondary"
      }}><MuiIcon aria-hidden="true" sx={{
          fontSize: 14
        }}>{'verified_user'}</MuiIcon> Every suggestion is yours to review</Box></Box>
    {tab === 'Workspace' ? <Box className="oi-capabilities" sx={{
      "@media(max-width:600px)": {
        "&.oi-capabilities": { gridTemplateColumns: "minmax(0,1fr)" },
        "& .oi-capability": { flexDirection: "row", justifyContent: "flex-start", gap: 1.5, py: 1.5 },
        "& .oi-cap-number": { mb: 0 },
        "& .oi-cap-link": { mt: 0, ml: "auto", alignItems: "center", gap: 0.5 }
      }
    }}>{Object.entries(decisionTasks).map(([key, item], index) => <ToggleButton type="button" disabled={pending} key={key} onClick={() => selectTask(key)} selected={task === key} value={key} className="oi-capability"><Box component="span" className="oi-cap-number">0{index + 1}</Box><Typography component="strong" variant="inherit">{item.title}</Typography><Box component="span">{item.description}</Box><Box component="span" className="oi-cap-link">{task === key ? 'Selected' : 'Explore'} <MuiIcon aria-hidden="true" sx={{
            fontSize: 14
          }}>{'arrow_forward'}</MuiIcon></Box></ToggleButton>)}</Box> : <Paper component="section" elevation={0} className="oi-lab" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}><Box sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1.5,
        mb: 1.5
      }}><Typography component="h2" variant="inherit">Decision controls</Typography>{<MuiIcon aria-hidden="true" sx={{
          fontSize: 18
        }}>{'science'}</MuiIcon>}</Box><Box className="oi-lab-grid"><FormLabel component="label">Model confidence threshold <Typography component="strong" variant="inherit">{threshold}%</Typography><Slider value={threshold} min={50} max={99} onChange={(_, value) => setThreshold(value)} aria-label="Model confidence threshold" /><Typography component="small" variant="inherit">Lower confidence results ask you to clarify. Local rules have no confidence score.</Typography></FormLabel><FormControlLabel control={<Checkbox size="small" checked={outage} disabled={pending} onChange={e => {
          setOutage(e.target.checked);
          setResult(null);
        }} />} label={<><Box component="span"><Typography component="strong" variant="inherit">Simulate provider outage</Typography><Typography component="small" variant="inherit">Use local rules and keep navigation available.</Typography></Box></>} sx={{
          m: 0,
          gap: 1,
          alignItems: "center"
        }} /></Box></Paper>}
    <Box className="oi-workbench"><Paper component="section" elevation={0} className="oi-composer" sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 1.5,
          mb: 1.5
        }}><Typography component="h2" variant="inherit">{definition.title}</Typography>{<MuiChip size="small" className="violet" label={<> {task === 'navigation' ? 'NAVIGATE' : task === 'mentor' ? 'ROUTE' : 'CLASSIFY'}</>} />}</Box><Typography component="p" variant="inherit" sx={{
          color: "text.secondary"
        }}>{task === 'navigation' ? 'Tell Orbit what you want to do.' : 'Paste a short question or idea to classify.'}</Typography><Box component="form" onSubmit={run} sx={{
          display: "grid",
          gap: 1.75
        }}><FormLabel component="label" htmlFor="orbit-input" className="sr-only">Your request</FormLabel><TextField multiline id="orbit-input" value={text} onChange={e => {
            setText(e.target.value);
            setResult(null);
          }} disabled={pending} required rows={4} slotProps={{
            htmlInput: {
              "minLength": 3,
              "maxLength": 3000
            }
          }} size="small" fullWidth={true} sx={{
            minWidth: 0
          }} /><Box className="oi-examples">{(task === 'navigation' ? ['I have 15 minutes today', 'Find my notes about retries', 'I want to compete with a friend'] : [definition.example]).map(example => <MuiButton type="button" disabled={pending} onClick={() => {
              setText(example);
              setResult(null);
            }} key={example}>{example} <MuiIcon aria-hidden="true" sx={{
                fontSize: 12
              }}>{'arrow_forward'}</MuiIcon></MuiButton>)}</Box><FormControlLabel control={<Checkbox size="small" checked={live} disabled={!canLive || pending} onChange={e => {
            setLive(e.target.checked);
            setResult(null);
          }} />} label={<><Box component="span">Use live Clef and send this request to Cloudflare.<Typography component="small" variant="inherit">{!config.intelligence ? 'Live decisions need server configuration. You can try local rules now.' : !user ? 'Sign in to use live decisions.' : 'Only the text above is sent. Your workspace and notes are not included.'}</Typography></Box></>} sx={{
            m: 0,
            gap: 1,
            alignItems: "center"
          }} /><MuiButton variant="contained" type="submit" disabled={pending || text.trim().length < 3}><MuiIcon aria-hidden="true" sx={{
              fontSize: 16
            }}>{'auto_awesome'}</MuiIcon>{pending ? 'Finding your next step…' : 'Find my next step'}<MuiIcon aria-hidden="true" sx={{
              fontSize: 15
            }}>{'arrow_forward'}</MuiIcon></MuiButton></Box></Paper>
    <Paper component="section" elevation={0} className="oi-result" sx={{
        minWidth: 0,
        border: 1,
        borderColor: "divider",
        borderRadius: 2,
        bgcolor: "background.paper",
        p: 2.5
      }}><Box className="oi-kicker"><MuiIcon aria-hidden="true" sx={{
            fontSize: 14
          }}>{'bolt'}</MuiIcon> THE NEXT STEP</Box>{result ? <Box aria-live="polite"><Box className="oi-result-icon"><MuiIcon aria-hidden="true" sx={{
              fontSize: 25
            }}>{'check'}</MuiIcon></Box><MuiChip size="small" className={" " + (review ? 'amber' : 'violet')} label={<> {review ? 'Review suggestion' : 'Suggestion ready'}</>} /><Typography component="h2" variant="inherit">{decisionTasks[result.task].options[result.choice]?.split(':')[0]}</Typography><Typography component="p" variant="inherit" sx={{
            color: "text.secondary"
          }}>{result.choice === 'unknown' ? 'Add a topic or a clear action and try again.' : result.source === 'Local rules' ? 'Matched keywords in your request. This is a rule-based suggestion.' : 'Clef selected this option from a fixed set of allowed choices.'}</Typography>{review && result.choice !== 'unknown' && <Typography component="p" variant="inherit" className="oi-notice">{result.matches?.length > 1 ? 'Your request matches several areas. Review the suggestion or make your request more specific.' : 'Model confidence is below your threshold. Clarify your request or open the suggestion yourself.'}</Typography>}{result.notice && <Typography component="p" variant="inherit" className="oi-notice">{result.notice}</Typography>}<Box className="oi-result-meta"><Box component="span">{result.source}</Box><Box component="span">{result.milliseconds} ms</Box></Box>{result.confidence !== null && <Box className="oi-probabilities"><Typography component="small" variant="inherit">Model confidence: {Math.round(result.confidence * 100)}% · threshold: {threshold}%</Typography>{Object.entries(result.probabilities).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key, value]) => <Box key={key}><Box component="span">{decisionTasks[result.task].options[key].split(':')[0]} <Typography component="b" variant="inherit">{Math.round(value * 100)}%</Typography></Box><LinearProgress variant="determinate" value={value * 100} role="meter" aria-label={key + ' probability'} aria-valuemin={0} aria-valuemax={100} /></Box>)}</Box>}{destination && <MuiButton variant="outlined" component={RouterLink} to={destination}>Open {result.task === 'mentor' ? 'AI Mentor' : result.task === 'topics' ? 'Knowledge Vault' : decisionTasks[result.task].options[result.choice].split(':')[0]}<MuiIcon aria-hidden="true" sx={{
              fontSize: 14
            }}>{'arrow_forward'}</MuiIcon></MuiButton>}{result.task !== 'navigation' && destination && <Typography component="small" variant="inherit" className="oi-handoff">Opens the existing screen. Review and apply the suggested mode or topic there.</Typography>}</Box> : <Box className="oi-result-empty"><Box className="oi-result-icon"><MuiIcon aria-hidden="true" sx={{
              fontSize: 30
            }}>{'explore'}</MuiIcon></Box><Typography component="h2" variant="inherit">A direction, not a detour.</Typography><Typography component="p" variant="inherit">Run a request to see the selected destination, its source, and any uncertainty.</Typography><Box><Box component="span">01 &nbsp; Understand the request</Box><Box component="span">02 &nbsp; Choose an allowed option</Box><Box component="span">03 &nbsp; Let you take the next step</Box></Box></Box>}</Paper></Box>
    {tab === 'Decision Lab' && <Paper component="section" elevation={0} className="oi-history" sx={{
      minWidth: 0,
      border: 1,
      borderColor: "divider",
      borderRadius: 2,
      bgcolor: "background.paper",
      p: 2.5
    }}><Box sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1.5,
        mb: 1.5
      }}><Typography component="h2" variant="inherit">This session’s decisions <MuiChip size="small" label={<> {history.length}</>} /></Typography>{history.length > 0 && <MuiButton variant="outlined" type="button" onClick={() => {
          setHistory([]);
          setResult(null);
        }}>Clear history</MuiButton>}</Box><Typography component="p" variant="inherit" sx={{
        color: "text.secondary"
      }}>Kept in memory for this page only. Requests are not saved to your learning history.</Typography>{history.length ? history.map(item => <Box className="oi-history-row" key={item.id}><Box component="span"><Typography component="strong" variant="inherit">{item.text}</Typography><Typography component="small" variant="inherit">{decisionTasks[item.task].title} · {item.source}</Typography></Box><MuiChip size="small" label={<> {item.choice}</>} /><Typography component="small" variant="inherit">{item.confidence === null ? 'No model score' : Math.round(item.confidence * 100) + '% confidence'}</Typography></Box>) : <Box className="oi-history-empty">Run your first request to inspect a decision here.</Box>}</Paper>}
    <Box className="oi-footer"><MuiIcon aria-hidden="true" sx={{
        fontSize: 16
      }}>{'verified_user'}</MuiIcon><Typography component="p" variant="inherit">Clef chooses between allowed options. Your AI Mentor writes explanations. Scheduling, progress and community moderation keep their existing rules.</Typography></Box>
  </Box>;
}
