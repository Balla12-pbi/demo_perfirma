// How a flowchart is made in Perfirma, in nine steps and four phases, each tied to where it happens.

export type GuidePhase = 'Prepare' | 'Map' | 'Draft & check' | 'Sign-off'
export const PHASES: GuidePhase[] = ['Prepare', 'Map', 'Draft & check', 'Sign-off']
export type GuideStep = { n: number, phase: GuidePhase, title: string, who: string, what: string[], output: string, where?: { label: string, path: string } }

export const GUIDE: GuideStep[] = [
  { n: 1, phase: 'Prepare', title: 'Gather the sources', who: 'Flowchart creator',
    what: ['Collect what describes the process today: the narrative, walkthrough notes, an existing diagram.', 'Perfirma reads a Word file, a PDF or a text file, or text pasted in.'],
    output: 'The sources for the process, in one place.', where: { label: 'Flowcharts', path: '/flowcharts' } },
  { n: 2, phase: 'Prepare', title: 'Take out sensitive data', who: 'Flowchart creator',
    what: ['Remove personal and sensitive data before anything is uploaded: names of customers or employees, bank details, salaries.', 'Perfirma does not scan for it. You confirm it in the checks (step 5).'],
    output: 'Sources that are safe to upload.' },
  { n: 3, phase: 'Map', title: 'Know what it maps to', who: 'Flowchart creator, with compliance',
    what: ['a. The business process, segment and entity: from the RCM controls on the flowchart.', 'b. The teams: each lane is a team, named from the Team field of your people.',
      'c. The risks: risks in the RCM.', 'd. The controls: controls in the RCM, by their reference.', 'e. IT dependencies: reports, interfaces and service organisations.',
      'f. AI use: tools recorded in the AI inventory.', 'g. IT systems: systems in the IT systems inventory.'],
    output: 'Every item on the flowchart matched to its record, or flagged as missing.', where: { label: 'Documentation Centre', path: '/documentation' } },
  { n: 4, phase: 'Draft & check', title: 'Draft the flowchart', who: 'Flowchart creator; AI drafts, you correct',
    what: ['Draft from a narrative: AI reads it and draws the steps by team, the decisions, and each control and risk on its step, matched to the RCM.', 'You see what it read and what it could not match before anything is saved. Or start a new flowchart and draw it yourself.'],
    output: 'A draft flowchart, version 1.', where: { label: 'Draft from a narrative', path: '/flowcharts' } },
  { n: 5, phase: 'Draft & check', title: 'Run the integrity checks', who: 'Flowchart creator',
    what: ['Ten checks run on the flowchart page: sources clean, mapped to a process, every step in a lane, risks and controls in the RCM and linked to each other, dependencies, AI and systems in their inventories and linked to a control, and a complete flow.',
      'The questions they raise come one at a time, each outlined on the chart: fix it, accept it with a reason, or ask the owner.'],
    output: 'Each check passed, or accepted with a reason the reviewer will see.' },
  { n: 6, phase: 'Draft & check', title: 'Make the updates', who: 'Flowchart creator; record owners',
    what: ['Edit the flowchart: saving starts a new version.', '“Add them as drafts” puts the systems, reports, interfaces and AI uses it names into their inventories, for their owners to complete and approve.'],
    output: 'An updated version, and draft records for their owners.' },
  { n: 7, phase: 'Sign-off', title: 'Each team signs its lane', who: 'Each team on the flowchart',
    what: ['Every team signs off the steps in its own lane, for this version.', 'Questions sent to owners arrive on the record they concern, and the answer stays there.'],
    output: 'Every lane signed off.' },
  { n: 8, phase: 'Sign-off', title: 'Send for review', who: 'Flowchart creator, then the reviewer',
    what: ['Once every lane is signed, send it for review. The reasons given in the checks go with it.', 'The reviewer approves it or sends it back saying why.'],
    output: 'The flowchart in review, with its notes.' },
  { n: 9, phase: 'Sign-off', title: 'Approve and keep it current', who: 'Reviewer (not the creator)',
    what: ['Approval makes it current in the flowchart inventory, with its owner.', 'It shows as review due a year after approval, or as soon as a change is reported on one of its controls.'],
    output: 'An approved flowchart, current in the inventory.', where: { label: 'Flowchart inventory', path: '/flowcharts' } }
]
