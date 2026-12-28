import { Accordion, AccordionSummary, AccordionDetails, Alert, Box, Button as MuiButton, Card, CardActions, CardContent, Checkbox, Chip, Dialog as MuiDialog, FormLabel, Icon as MuiIcon, IconButton, List, ListItem, ListItemButton, ListItemText, Stack, SvgIcon, Tabs, Tab, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery, FormControlLabel, TextField } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import metadata from '../shared/roadmap-design-meta.json';
import graph from '../shared/roadmap-graph.json';
import { engineeringPaths, pathActivities, pathSchedule, combinePathSchedule } from '../shared/engineering-paths.js';
import { roadmap, problems } from '../shared/catalog.js';
import { addDays, localDay, planSchedule, assertPathPreviewDay } from '../shared/model.js';
import { useApp } from './ui.jsx';
const hours = minutes => Number((minutes / 60).toFixed(1)) + ' ' + (minutes === 60 ? 'hr' : 'hrs');
const icons = {
  backend: 'dns',
  systems: 'hub',
  databases: 'database',
  ai: 'psychology',
  frontend: 'web',
  cloud: 'cloud',
  fundamentals: 'memory',
  quality: 'verified_user'
};
const pathMeta = p => metadata.find(m => m.title === p.title) || {
  description: p.description,
  skills: p.modules.slice(0, 3).map(m => m.title)
};
const alias = {
  'Two Pointers': 'Two Pointers',
  'Arrays & Hashing': 'Arrays & Hashing',
  'Sliding Win.': 'Sliding Window',
  'Heap / Priority Q': 'Heap / Priority Queue',
  '1-D DP': 'Dynamic Programming',
  '2-D DP': 'Dynamic Programming',
  'Bitwise': 'Bit Manipulation',
  'Adv. Graphs': 'Graphs'
};
export default function RoadmapDesign() {
  const {
    state,
    act,
    pending
  } = useApp();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const mobile = useMediaQuery('(max-width:800px)');
  const [patternDesign, setPatternDesign] = useState('graph');
  const [tab, setTab] = useState(params.has('path') ? 'Engineering paths' : 'DSA patterns'),
    [group, setGroup] = useState('All paths'),
    [path, setPath] = useState(() => engineeringPaths.find(item => item.id === params.get('path')) ?? null),
    [module, setModule] = useState(0),
    [pattern, setPattern] = useState('Two Pointers');
  const [adding, setAdding] = useState(false),
    [target, setTarget] = useState(''),
    [pace, setPace] = useState(60),
    [selected, setSelected] = useState([]),
    [split, setSplit] = useState(false),
    [reviewed, setReviewed] = useState(false),
    [editing, setEditing] = useState(false),
    [error, setError] = useState('');
  const [placement, setPlacement] = useState('after');
  const [previewNow, setPreviewNow] = useState(() => new Date());
  const entry = state.enrollments.find(e => e.id === target);
  const openAdd = p => {
    setPath(p);
    setPreviewNow(new Date());
    setPlacement('after');
    setTarget(state.activePlan || '');
    setSelected(pathActivities(p).map(({
      id,
      title,
      minutes
    }) => ({
      id,
      title,
      minutes
    })));
    setPace(60);
    setSplit(false);
    setReviewed(false);
    setEditing(false);
    setError('');
    setAdding(true);
  };
  const update = (id, values) => {
    setSelected(items => items.map(t => t.id === id ? {
      ...t,
      ...values
    } : t));
    setReviewed(false);
  };
  let days = [],
    issue = '',
    offset = entry?.plan.days.length ?? 0;
  if (path && adding) try {
    days = pathSchedule(path, selected, pace, split);
    if (entry && placement === 'together') {
      const combined = combinePathSchedule(entry.plan.days, days, Number(pace), split, planSchedule(entry, state.preferences.timezone, previewNow).currentDay);
      offset = combined.offset;
      days = combined.days.slice(offset);
    }
  } catch (e) {
    issue = e.message;
  }
  if (entry && !issue && adding) {
    if (planSchedule(entry, state.preferences.timezone, previewNow).currentDay > entry.plan.days.length) issue = 'This plan ended before today. Create a new personal plan.';else if (days.length + offset > 90) issue = 'The combined schedule exceeds 90 days. Reduce the syllabus or create a new plan.';else if (entry.plan.sources.some(s => s.name === 'Engineering path: ' + path.id)) issue = 'This path is already included. Edit it in Plans.';
  }
  const start = entry ? addDays(planSchedule(entry, state.preferences.timezone, previewNow).start, offset) : localDay(previewNow, state.preferences.timezone);
  const previewDay = localDay(previewNow, entry?.timezone ?? state.preferences.timezone);
  const confirm = async () => {
    try {
      assertPathPreviewDay(previewDay, entry?.timezone ?? state.preferences.timezone);
      const result = await act({
        type: 'path-plan',
        pathId: path.id,
        pathVersion: path.version,
        target,
        previewDay,
        placement: entry ? placement : 'after',
        revision: entry?.editVersion ?? 0,
        pace,
        activities: selected,
        split,
        reviewed
      });
      navigate('/app/plans?run=' + result.id);
    } catch (e) {
      setPreviewNow(new Date());
      setReviewed(false);
      setError(e.message);
    }
  };
  const ordered = [...metadata.map(m => engineeringPaths.find(p => p.title === m.title)), ...engineeringPaths.filter(p => !metadata.some(m => m.title === p.title))].filter(Boolean);
  const diagram = graph[mobile ? 'mobile' : 'desktop'];
  const graphWidth = Number(diagram.viewBox.split(' ')[2]);
  const related = problems.filter(item => item.topic === pattern);
  return <Stack id="roadmap-design" spacing={3}>
 <Stack direction="row" sx={{
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 2,
      flexWrap: 'wrap'
    }}><Box><Typography component="h1" variant="h4">Learning roadmaps</Typography><Typography color="text.secondary">See how skills connect and choose what to learn next.</Typography></Box>{path && <MuiButton onClick={() => setPath(null)}>Engineering paths</MuiButton>}</Stack>
 <Tabs value={tab} selectionFollowsFocus onChange={(_, value) => {
      setTab(value);
      setPath(null);
    }} aria-label="Roadmap views" variant="fullWidth" sx={{
      minWidth: 0,
      '& .MuiTab-root': {
        minWidth: 0,
        px: 1,
        whiteSpace: 'normal'
      }
    }}><Tab label="DSA patterns" value="DSA patterns" id="roadmap-dsa-tab" aria-controls="roadmap-dsa-panel" /><Tab label="Engineering paths" value="Engineering paths" id="roadmap-engineering-tab" aria-controls="roadmap-engineering-panel" /></Tabs>
 {tab === 'DSA patterns' ? <Box role="tabpanel" id="roadmap-dsa-panel" aria-labelledby="roadmap-dsa-tab" sx={{
      display: 'grid',
      gridTemplateColumns: {
        xs: 'minmax(0,1fr)',
        lg: 'minmax(0,2fr) minmax(240px,1fr)'
      },
      gap: 2
    }}>
 <Card variant="outlined" sx={{
        minWidth: 0
      }}><CardContent><Typography variant="body2" color="text.secondary" sx={{
            mb: 2
          }}>Click any pattern node to inspect problems &amp; prerequisites</Typography><ToggleButtonGroup exclusive value={patternDesign} aria-label="Pattern design" onChange={(_, value) => value !== null && setPatternDesign(value)} sx={{
            mb: 2
          }}><ToggleButton value="graph">Graph</ToggleButton><ToggleButton value="list">MUI list</ToggleButton></ToggleButtonGroup>
 {patternDesign === 'graph' ? <Box aria-label="DSA pattern dependency tree" sx={{
            overflowX: 'auto',
            maxWidth: '100%'
          }}><Box sx={{
              position: 'relative',
              width: '100%',
              maxWidth: graphWidth,
              mx: 'auto',
              height: diagram.height
            }}><SvgIcon preserveAspectRatio="none" viewBox={diagram.viewBox} aria-hidden="true" sx={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                fill: 'none'
              }}>{diagram.paths.map((p, i) => <path key={i} d={p.d} stroke={p.stroke} strokeWidth={p['stroke-width']} strokeDasharray={p['stroke-dasharray']} fill="none" />)}</SvgIcon>{diagram.nodes.map(node => {
                const name = alias[node.label] || node.label;
                return <ToggleButton key={node.label} value={name} selected={pattern === name} onClick={() => setPattern(name)} sx={{
                  position: 'absolute',
                  top: node.position.top,
                  left: (parseFloat(node.position.left) / graphWidth * 100) + '%',
                  width: (parseFloat(node.position.width) / graphWidth * 100) + '%',
                  fontSize: mobile ? 12 : 13,
                  lineHeight: 1.2,
                  minHeight: 44,
                  px: 0.25,
                  py: 0.5,
                  bgcolor: 'background.paper',
                  borderColor: 'divider',
                  borderRadius: 1
                }}>{node.label}</ToggleButton>;
              })}</Box></Box> : <List aria-label="DSA patterns list" disablePadding>{graph.desktop.nodes.map(node => {
              const name = alias[node.label] || node.label;
              return <ListItem key={node.label} disablePadding><ListItemButton selected={pattern === name} aria-pressed={pattern === name} onClick={() => setPattern(name)}><ListItemText primary={node.label} secondary={roadmap.find(row => row[0] === name)?.[1]} /></ListItemButton></ListItem>;
            })}</List>}
 </CardContent></Card><Card component="section" variant="outlined" aria-label="Selected pattern details" sx={{
        alignSelf: 'start'
      }}><CardContent><Stack spacing={2}><Chip size="small" label={'Selected pattern · ' + related.length + ' problems'} sx={{
              alignSelf: 'start'
            }} /><Typography component="h2" variant="h5">{pattern}</Typography><Typography>{roadmap.find(row => row[0] === pattern)?.[1] || 'Explore this pattern through practice.'}</Typography><Typography variant="overline">Key problems</Typography>{related.map(item => <MuiButton key={item.id} onClick={() => navigate('/app/coding?problem=' + item.id)}>{item.title} · {item.difficulty}</MuiButton>)}<MuiButton variant="contained" onClick={() => navigate('/app/coding?topic=' + encodeURIComponent(pattern))}>Practice {pattern}</MuiButton><MuiButton onClick={() => navigate('/app/plans')}>Add to Learning Plan</MuiButton></Stack></CardContent></Card>
 </Box> : <Stack role="tabpanel" id="roadmap-engineering-panel" aria-labelledby="roadmap-engineering-tab" spacing={2}>
 {path ? <>
 <Stack direction="row" sx={{
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap'
        }}><Typography component="h2" variant="h5">{path.title}</Typography><MuiButton variant="contained" onClick={() => openAdd(path)}>＋ Add to plan</MuiButton></Stack><Typography>{pathMeta(path).description}</Typography><Typography>{path.modules.length} modules · {hours(pathActivities(path).reduce((n, item) => n + item.minutes, 0))}</Typography><Typography variant="h6">Core skills</Typography><Stack direction="row" sx={{
          gap: 1,
          flexWrap: 'wrap'
        }}>{pathMeta(path).skills.map(skill => <Chip key={skill} label={skill} />)}</Stack>
 <Typography component="h2" variant="h6">Syllabus modules</Typography>{path.modules.map((item, i) => <Accordion key={item.id} expanded={module === i} onChange={(_, expanded) => setModule(expanded ? i : -1)}><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">expand_more</MuiIcon>}>M{i + 1}: {item.title}</AccordionSummary><AccordionDetails><List disablePadding>{item.activities.map(activity => <ListItem key={activity.id} disablePadding><ListItemButton component={activity.url ? 'a' : RouterLink} href={activity.url || undefined} to={activity.url ? undefined : '/app/vault'} target={activity.url ? '_blank' : undefined} rel="noopener noreferrer"><ListItemText primary={activity.title} secondary={activity.minutes + ' min'} /></ListItemButton></ListItem>)}</List></AccordionDetails></Accordion>)}
 </> : <>
 <ToggleButtonGroup exclusive value={group} onChange={(_, value) => value !== null && setGroup(value)} aria-label="Path group" sx={{
          flexWrap: 'wrap'
        }}>{['All paths', 'Core Systems', 'Product & AI', 'Infra & Quality'].map(value => <ToggleButton key={value} value={value}>{value === 'All paths' ? 'All paths (' + ordered.length + ')' : value}</ToggleButton>)}</ToggleButtonGroup>
 <Box aria-label="Engineering learning paths" sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0,1fr)',
            md: 'repeat(2,minmax(0,1fr))'
          },
          gap: 2
        }}>{ordered.filter(item => group === 'All paths' || item.group === group).map(item => <Card key={item.id} component="article" variant="outlined"><CardContent><Stack spacing={2}><MuiIcon aria-hidden="true" color="primary">{icons[item.id]}</MuiIcon><Typography component="h2" variant="h6">{item.title}</Typography><Typography>{pathMeta(item).description}</Typography><Typography color="text.secondary">{item.modules.length} modules · {hours(pathActivities(item).reduce((n, t) => n + t.minutes, 0))}</Typography><Stack direction="row" sx={{
                  gap: 1,
                  flexWrap: 'wrap'
                }}>{pathMeta(item).skills.map(skill => <Chip key={skill} label={skill} size="small" />)}</Stack></Stack></CardContent><CardActions><MuiButton onClick={() => {
                setPath(item);
                setModule(0);
              }}>{mobile ? 'Syllabus' : 'View syllabus'}</MuiButton><MuiButton onClick={() => openAdd(item)}>Add to plan</MuiButton></CardActions></Card>)}</Box>
 </>}
 </Stack>}
 {adding && <MuiDialog open disablePortal onClose={() => setAdding(false)} slotProps={{
      paper: {
        "aria-label": "Add " + path.title + " to plan",
        className: "rd-dialog",
        sx: {
          p: 3,
          gap: 2,
          maxWidth: 672,
          width: "calc(100% - 32px)",
          maxHeight: "90dvh"
        }
      }
    }} aria-labelledby="roadmap-enrollment-title">
    <Box component="header" sx={[{
        display: "flex"
      }, {
        justifyContent: "space-between"
      }, {
        alignItems: "flex-start"
      }, {
        gap: "16px"
      }, {
        paddingBottom: "16px"
      }, {
        borderBottomWidth: "1px"
      }, {
        "--tw-border-opacity": "1",
        borderColor: "divider"
      }]}><Box sx={[{
          display: "flex"
        }, {
          gap: "12px"
        }, {
          alignItems: "center"
        }]}><MuiIcon aria-hidden="true" sx={[{
            width: "40px"
          }, {
            height: "40px"
          }, {
            borderRadius: "8px"
          }, {
            "--tw-bg-opacity": "1",
            backgroundColor: "background.paper"
          }, {
            "--tw-text-opacity": "1",
            color: "text.primary"
          }, {
            display: "flex"
          }, {
            alignItems: "center"
          }, {
            justifyContent: "center"
          }]}>{icons[path.id]}</MuiIcon><Box><Typography component="h1" variant="inherit" sx={[{
              fontFamily: "Space Grotesk,sans-serif"
            }, {
              fontSize: "22px",
              lineHeight: "28px",
              letterSpacing: "-.15px",
              fontWeight: "600"
            }]} id="roadmap-enrollment-title">Add {path.title} to plan</Typography><Box component="span" sx={[{
              fontFamily: "Space Mono,monospace"
            }, {
              fontSize: "12px",
              lineHeight: "16px",
              letterSpacing: "0",
              fontWeight: "400"
            }, {
              "--tw-text-opacity": "1",
              color: "text.secondary"
            }]}>{path.modules.length} modules • {hours(pathActivities(path).reduce((n, t) => n + t.minutes, 0))} total • {path.level}</Box></Box></Box><IconButton type="button" aria-label="Close modal" onClick={() => setAdding(false)}><MuiIcon aria-hidden="true" className="material-symbols-outlined">{'close'}</MuiIcon></IconButton></Box>
    <Box component="section"><FormLabel component="label" sx={[{
          display: "block"
        }, {
          fontFamily: "Geist,sans-serif"
        }, {
          fontSize: "12px",
          lineHeight: "16px",
          letterSpacing: ".2px",
          fontWeight: "500"
        }]}>1. Choose target learning plan</FormLabel><Box sx={[{
          display: "grid"
        }, {
          gridTemplateColumns: "repeat(1,minmax(0,1fr))"
        }, {
          "@media (min-width:640px)": {
            gridTemplateColumns: "repeat(2,minmax(0,1fr))"
          }
        }, {
          gap: "12px"
        }]}>{[...state.enrollments.map(e => ({
            id: e.id,
            title: e.plan.title,
            subtitle: (e.id === state.activePlan ? 'Active plan' : 'Enrolled plan') + ' • ' + Math.round(e.plan.days.flatMap(d => d.tasks).reduce((n, t) => n + t.minutes, 0) / e.plan.days.length) + ' mins/day'
          })), {
            id: '',
            title: 'Create new plan',
            subtitle: 'Dedicated track: “' + path.title + '”'
          }].map(e => <ToggleButton type="button" key={e.id} onClick={() => {
            setTarget(e.id);
            setReviewed(false);
          }} sx={[{
            padding: "14px"
          }, {
            borderRadius: "8px"
          }, {
            borderWidth: "1px"
          }, {
            textAlign: "left"
          }, {
            display: "flex"
          }, {
            flexDirection: "column"
          }, {
            gap: "4px"
          }, target === e.id ? Object.assign({}, {
            backgroundColor: "background.paper"
          }, {
            "--tw-border-opacity": "1",
            borderColor: "primary.main"
          }) : Object.assign({}, {
            "--tw-bg-opacity": "1",
            backgroundColor: "background.paper"
          }, {
            "--tw-border-opacity": "1",
            borderColor: "divider"
          })]} value={e.id} selected={target === e.id}><Box component="span" sx={[{
              display: "flex"
            }, {
              justifyContent: "space-between"
            }, {
              gap: "8px"
            }, {
              fontFamily: "Geist,sans-serif"
            }, {
              fontSize: "14px",
              lineHeight: "20px",
              letterSpacing: "0",
              fontWeight: "600"
            }]}>{e.title}<MuiIcon aria-hidden="true" sx={[{
                fontSize: "14px",
                lineHeight: "20px",
                letterSpacing: "0",
                fontWeight: "400"
              }]}>{target === e.id ? 'radio_button_checked' : 'radio_button_unchecked'}</MuiIcon></Box><Box component="span" sx={[{
              fontSize: "12px",
              lineHeight: "16px",
              letterSpacing: ".1px",
              fontWeight: "400"
            }, {
              "--tw-text-opacity": "1",
              color: "text.secondary"
            }]}>{e.subtitle}</Box></ToggleButton>)}</Box></Box>
    {entry && <Box component="section"><TextField value={placement} onChange={e => {
          setPlacement(e.target.value);
          setReviewed(false);
        }} slotProps={{
          htmlInput: {
            "aria-label": "When to study this path"
          },
          inputLabel: { shrink: true },
          select: {
            native: true
          }
        }} label="When to study this path" size="small" fullWidth={true} select={true} sx={{
          minWidth: 0
        }}><option value="after">After the existing plan</option><option value="together">Study both together</option></TextField><Typography component="p" variant="inherit">Together mode fills spare time from today within your combined daily pace. Days at capacity are skipped; remaining work extends the plan.</Typography></Box>}<Box component="section"><Box sx={[{
          display: "flex"
        }, {
          justifyContent: "space-between"
        }, {
          gap: "12px"
        }]}><FormLabel component="label" sx={[{
            fontSize: "12px",
            lineHeight: "16px",
            letterSpacing: ".2px",
            fontWeight: "500"
          }]}>2. Daily study pace</FormLabel><Box component="span" sx={[{
            fontSize: "12px",
            lineHeight: "16px",
            letterSpacing: "0",
            fontWeight: "400"
          }, {
            fontFamily: "Space Mono,monospace"
          }]}>{days.length} sessions • Finishes {addDays(start, Math.max(0, days.length - 1))}</Box></Box><Box sx={[{
          display: "grid"
        }, {
          gridTemplateColumns: "repeat(3,minmax(0,1fr))"
        }, {
          gap: "10px"
        }]}>{[30, 60, 90].map(n => <MuiButton type="button" key={n} onClick={() => {
            setPace(n);
            setReviewed(false);
          }} sx={[{
            paddingTop: "10px",
            paddingBottom: "10px"
          }, {
            paddingLeft: "12px",
            paddingRight: "12px"
          }, {
            borderRadius: "8px"
          }, {
            borderWidth: "1px"
          }, {
            fontFamily: "Geist,sans-serif"
          }, {
            fontSize: "12px",
            lineHeight: "16px",
            letterSpacing: ".2px",
            fontWeight: "500"
          }, pace === n ? Object.assign({}, {
            "--tw-bg-opacity": "1",
            backgroundColor: "background.paper"
          }, {
            "--tw-border-opacity": "1",
            borderColor: "primary.main"
          }, {
            "--tw-text-opacity": "1",
            color: "text.primary"
          }) : Object.assign({}, {
            "--tw-bg-opacity": "1",
            backgroundColor: "background.paper"
          }, {
            "--tw-border-opacity": "1",
            borderColor: "divider"
          }, {
            "--tw-text-opacity": "1",
            color: "text.secondary"
          })]}>{n === 60 ? '1 hr / day' : n === 90 ? '1.5 hrs / day' : '30 mins / day'}</MuiButton>)}</Box></Box>
    <Box component="section"><Box sx={[{
          display: "flex"
        }, {
          justifyContent: "space-between"
        }]}><Box component="span" sx={[{
            fontSize: "12px",
            lineHeight: "16px",
            letterSpacing: ".2px",
            fontWeight: "500"
          }]}>3. Modules to include</Box><Box component="span" sx={[{
            fontFamily: "Space Mono,monospace"
          }, {
            fontSize: "12px",
            lineHeight: "16px",
            letterSpacing: "0",
            fontWeight: "400"
          }, {
            "--tw-text-opacity": "1",
            color: "text.secondary"
          }]}>{path.modules.filter(m => m.activities.some(t => selected.some(a => a.id === t.id))).length} of {path.modules.length} selected</Box></Box><Box sx={[{
          display: "grid"
        }, {
          gridTemplateColumns: "repeat(1,minmax(0,1fr))"
        }, {
          "@media (min-width:640px)": {
            gridTemplateColumns: "repeat(2,minmax(0,1fr))"
          }
        }, {
          gap: "8px"
        }]}>{path.modules.map((m, i) => {
            const checked = m.activities.every(t => selected.some(a => a.id === t.id));
            return <FormLabel component="label" key={m.id} sx={[{
              display: "flex"
            }, {
              alignItems: "center"
            }, {
              justifyContent: "space-between"
            }, {
              gap: "8px"
            }, {
              padding: "10px"
            }, {
              borderRadius: "8px"
            }, {
              "--tw-bg-opacity": "1",
              backgroundColor: "background.paper"
            }, {
              borderWidth: "1px"
            }, {
              "--tw-border-opacity": "1",
              borderColor: "divider"
            }, {
              cursor: "pointer"
            }]}><Box component="span" sx={[{
                display: "flex"
              }, {
                gap: "8px"
              }, {
                alignItems: "center"
              }]}><Checkbox size="small" checked={checked} onChange={e => {
                  setSelected(items => e.target.checked ? [...items.filter(t => !m.activities.some(a => a.id === t.id)), ...m.activities.map(({
                    id,
                    title,
                    minutes
                  }) => ({
                    id,
                    title,
                    minutes
                  }))] : items.filter(t => !m.activities.some(a => a.id === t.id)));
                  setReviewed(false);
                }} /><Box component="span" sx={[{
                  fontSize: "12px",
                  lineHeight: "16px",
                  letterSpacing: ".1px",
                  fontWeight: "400"
                }]}>M{i + 1}: {m.title}</Box></Box><Box component="span" sx={[{
                fontFamily: "Space Mono,monospace"
              }, {
                fontSize: "12px",
                lineHeight: "16px",
                letterSpacing: "0",
                fontWeight: "400"
              }, {
                flexShrink: "0"
              }]}>{hours(m.activities.reduce((n, t) => n + t.minutes, 0))}</Box></FormLabel>;
          })}</Box></Box>
    <Box className="rd-review"><Typography component="p" variant="inherit">Only your enrolled copy changes. Existing work is preserved; added modules start {start}. The selected plan will be pinned to Today.</Typography>{issue && <Alert severity="error">{issue}</Alert>}<FormControlLabel control={<Checkbox size="small" checked={split} onChange={e => {
          setSplit(e.target.checked);
          setReviewed(false);
        }} />} label={<> Split activities that exceed the daily pace</>} sx={{
          m: 0,
          gap: 1,
          alignItems: "center"
        }} /><MuiButton type="button" onClick={() => setEditing(!editing)}>Edit activities or exclude optional items</MuiButton>{editing && <><MuiButton type="button" onClick={() => {
            setSelected(items => items.filter(t => !pathActivities(path).find(a => a.id === t.id)?.optional));
            setReviewed(false);
          }}>Exclude optional reflections</MuiButton>{pathActivities(path).map(t => {
            const item = selected.find(a => a.id === t.id);
            return <Box className="rd-edit" key={t.id}><Checkbox size="small" checked={!!item} onChange={e => {
                setSelected(items => e.target.checked ? [...items, {
                  id: t.id,
                  title: t.title,
                  minutes: t.minutes
                }] : items.filter(a => a.id !== t.id));
                setReviewed(false);
              }} slotProps={{
                input: {
                  "aria-label": 'Include ' + t.title
                }
              }} />{item ? <><TextField value={item.title} onChange={e => update(t.id, {
                  title: e.target.value
                })} slotProps={{
                  htmlInput: {
                    "aria-label": 'Title ' + t.id
                  }
                }} size="small" fullWidth={true} sx={{
                  minWidth: 0
                }} /><TextField type="number" value={item.minutes} onChange={e => update(t.id, {
                  minutes: Number(e.target.value)
                })} slotProps={{
                  htmlInput: {
                    "aria-label": 'Minutes ' + t.id,
                    "min": "1",
                    "max": "240"
                  }
                }} size="small" fullWidth={true} sx={{
                  minWidth: 0
                }} /></> : <Box component="span">{t.title} · Excluded</Box>}</Box>;
          })}</>}<Accordion><AccordionSummary expandIcon={<MuiIcon aria-hidden="true">{'expand_more'}</MuiIcon>}>Review scheduled days</AccordionSummary><AccordionDetails sx={{
            p: 0
          }}>{days.map((d, i) => <Typography component="p" variant="inherit" key={i}>{addDays(start, i)} · {d.tasks.map(t => t.title + ' (' + t.minutes + 'm)').join(' · ')}</Typography>)}</AccordionDetails></Accordion><FormControlLabel control={<Checkbox size="small" checked={reviewed} onChange={e => setReviewed(e.target.checked)} />} label={<> I reviewed the schedule and included / excluded activities.</>} sx={{
          m: 0,
          gap: 1,
          alignItems: "center"
        }} /></Box>
    {error && <Alert severity="error">{error}</Alert>}<Box component="footer" sx={[{
        display: "flex"
      }, {
        justifyContent: "flex-end"
      }, {
        gap: "12px"
      }, {
        paddingTop: "8px"
      }, {
        borderTopWidth: "1px"
      }, {
        "--tw-border-opacity": "1",
        borderColor: "divider"
      }]}><MuiButton type="button" onClick={() => setAdding(false)} sx={[{
          paddingLeft: "16px",
          paddingRight: "16px"
        }, {
          paddingTop: "8px",
          paddingBottom: "8px"
        }, {
          borderRadius: "8px"
        }, {
          borderWidth: "1px"
        }, {
          "--tw-border-opacity": "1",
          borderColor: "divider"
        }, {
          "--tw-bg-opacity": "1",
          backgroundColor: "background.paper"
        }, {
          fontSize: "12px",
          lineHeight: "16px",
          letterSpacing: ".2px",
          fontWeight: "500"
        }]}>Cancel</MuiButton><MuiButton type="button" disabled={pending || !!issue || !reviewed || !selected.length} onClick={confirm} sx={[{
          paddingLeft: "20px",
          paddingRight: "20px"
        }, {
          paddingTop: "8px",
          paddingBottom: "8px"
        }, {
          borderRadius: "8px"
        }, {
          "--tw-bg-opacity": "1",
          backgroundColor: "primary.main"
        }, {
          "--tw-text-opacity": "1",
          color: "primary.contrastText"
        }, {
          fontFamily: "Geist,sans-serif"
        }, {
          fontSize: "14px",
          lineHeight: "20px",
          letterSpacing: "0",
          fontWeight: "600"
        }]}>＋ Add {path.modules.filter(m => m.activities.some(t => selected.some(a => a.id === t.id))).length} modules to plan</MuiButton></Box>
   </MuiDialog>}
 </Stack>;
}
