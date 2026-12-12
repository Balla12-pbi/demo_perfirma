# ABC plc December pack (fictional)

The company's own inventories and documents, to test Perfirma against the customers' comments of 4 December 2026, with **`Perfirma test guide – 4 Dec comments.html`**: each comment, whether Perfirma does it today, and checks to tick with these files.

Start from the ABC plc company: either the demo SQL (`../ABC plc demo.sql`) or the uploads in `../upload/`.

| # | File | What it is | Where in Perfirma |
| --- | --- | --- | --- |
| 07 | `07 Group IT application inventory.xlsx` | IT's 12 applications, in its own IDs; 9 used by OTC controls | IT systems → Upload your inventory (as are 08 to 11 on their inventories) |
| 08 | `08 Group IT interface register.xlsx` | 9 interfaces: manual + interface (CON-05), automated + interface (CON-03), one mistake, one unused | Interfaces |
| 09 | `09 IT report inventory.xlsx` | IT's 17 reports in its own IDs; 15 are the RCM's | IT dependencies → Reports |
| 10 | `10 AI register.xlsx` | 4 AI uses, 2 in key controls | AI in controls |
| 11 | `11 Third-party provider register.xlsx` | 6 providers (covered, a gap, SOC 2 only, controls in place instead, outside OTC) and BlackLine's CUECs | Service organisations |
| 12 | `12 Finance data dictionary.xlsx` | Key data definitions, one defined twice, one with no owner | Key fields on reports, interfaces, AI; then Data |
| 13 | `13 RCM extract – December (interfaces and a journal control).xlsx` | The RCM with interfaces filled in, and CON-07, a journal control done by many people | Master data → RCM extract |
| 14–17 | Desk procedures for CON-05, CON-03 (automated), CON-01, CON-04 | For the workflows | Control workflows |
| 18 | `18 BlackLine – service organisation relationship note.docx` | What the relationship owner records and signs | Service organisations |
| 19 | `19 CON-06 November 2026 – evidence location and reviewer notes.docx` | The evidence link and the time it took | Control Execution |

The inventories use the company's own IDs and column names on purpose: uploading them with a suggested mapping is what the comments ask for.

Rebuild: `node samples/abc/dec-pack/generate.js` (the files; needs `../upload/04 RCM extract.xlsx`) and `node samples/abc/dec-pack/guide.js` (the test guide). The statuses in the guide are set in `guide.js`, from the code as of 6 December 2026: update them there as features land.
