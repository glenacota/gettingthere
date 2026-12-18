// Characterization corpus recorded from the language packs BEFORE the
// shared phrasing toolkit was extracted (ADR 0006). These are pinned
// observations of real behaviour, not preferences: do not regenerate this
// file to make a refactor pass. If a change is intentional, review the diff
// case by case.
//
// Each pack entry holds:
//   parse:        { text, result }            raw parser output, diagnostics included
//   render:       { instructions, text }
//   gapFill:      { instructions, templates } templates serialized part by part
//   taskQuestion: { startId, destinationId, text }
//   normalize:    { text, normalized }

export const CORPUS = {
  "de": {
    "parse": [
      {
        "text": "Gehen Sie geradeaus.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "STRAIGHT"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Bitte gehen Sie geradeaus, dann biegen Sie links ab und danach kehren Sie um;",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "STRAIGHT"
            },
            {
              "type": "TURN",
              "turn": "left"
            },
            {
              "type": "TURN",
              "turn": "around"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Gehen Sie bis zum Bahnhof.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "UNTIL",
              "landmark": "central-station"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Gehen Sie bis zur Bahnhof.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "UNTIL",
              "landmark": "central-station"
            }
          ],
          "diagnostics": [
            {
              "code": "WRONG_ARTICLE_OR_CASE",
              "message": "After “bis” use “zum” for a masculine or neuter place, e.g. “bis zum Bahnhof”.",
              "severity": "note",
              "clauseIndex": 0
            }
          ]
        }
      },
      {
        "text": "Nehmen Sie die 2. Strase links.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "TYPO_SUGGESTION",
              "message": "Did you mean “Nehmen Sie die zweite Straße links.”?",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "nehmen sie die 2. strase links",
              "suggestion": "Nehmen Sie die zweite Straße links."
            }
          ]
        }
      },
      {
        "text": "Biegen Sie a Markt links ab.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "This phrasing was not recognized.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "biegen sie a markt links ab"
            }
          ]
        }
      },
      {
        "text": "Gehen Sie bis zum Café.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "AMBIGUOUS_LANDMARK",
              "message": "Name the landmark by its proper name.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "gehen sie bis zum café"
            }
          ]
        }
      },
      {
        "text": "Gehen Sie geradeaus. Irgendwas.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "This phrasing was not recognized.",
              "severity": "error",
              "clauseIndex": 1,
              "clause": "irgendwas"
            }
          ]
        }
      },
      {
        "text": "Nimm die 1. Straße links.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "This phrasing was not recognized.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "nimm die 1. strasse links"
            }
          ]
        }
      },
      {
        "text": "Sie sind angekommen. Gehen Sie geradeaus.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "ARRIVE_NOT_FINAL",
              "message": "\"Arrived\" must be the last instruction.",
              "severity": "error"
            }
          ]
        }
      },
      {
        "text": "",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "EMPTY_DIRECTIONS",
              "message": "Enter some directions.",
              "severity": "error"
            }
          ]
        }
      },
      {
        "text": "Biegen Sie an der nächsten Kreuzung links ab.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "UNTIL",
              "target": "junction"
            },
            {
              "type": "TURN",
              "turn": "left"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Nehmen Sie die zweite links.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "TAKE_NTH",
              "n": 2,
              "side": "left"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Gehen Sie nach links.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "TURN",
              "turn": "left"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Gehen Sie an der Fluss entlang.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "ALONG",
              "feature": "river"
            }
          ],
          "diagnostics": [
            {
              "code": "WRONG_ARTICLE_OR_CASE",
              "message": "Check the article and case.",
              "severity": "note",
              "clauseIndex": 0
            }
          ]
        }
      },
      {
        "text": "Gehen Sie weiter geradeaus.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "STRAIGHT"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Gehen Sie rückwärts.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "This phrasing was not recognized.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "gehen sie rückwaerts"
            }
          ]
        }
      },
      {
        "text": "Nehmen Sie die weite Straße links.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "TYPO_SUGGESTION",
              "message": "Did you mean “Nehmen Sie die zweite Straße links.”?",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "nehmen sie die weite strasse links",
              "suggestion": "Nehmen Sie die zweite Straße links."
            }
          ]
        }
      }
    ],
    "render": [
      {
        "instructions": [
          {
            "type": "TURN",
            "turn": "left"
          },
          {
            "type": "TURN",
            "turn": "right"
          },
          {
            "type": "TURN",
            "turn": "around"
          },
          {
            "type": "STRAIGHT"
          },
          {
            "type": "TAKE_NTH",
            "n": 2,
            "side": "left"
          },
          {
            "type": "TURN_AT",
            "landmark": "north-market",
            "side": "right"
          },
          {
            "type": "UNTIL",
            "landmark": "north-school"
          },
          {
            "type": "UNTIL",
            "target": "junction"
          },
          {
            "type": "PASS",
            "landmark": "bridge-cafe"
          },
          {
            "type": "CROSS",
            "kind": "bridge"
          },
          {
            "type": "CROSS",
            "kind": "street"
          },
          {
            "type": "ALONG",
            "feature": "river"
          },
          {
            "type": "ARRIVE"
          }
        ],
        "text": "Biegen Sie links ab. Danach biegen Sie rechts ab. Danach kehren Sie um. Danach gehen Sie geradeaus. Dann nehmen Sie die zweite Straße links. Dort biegen Sie am Markt rechts ab. Danach gehen Sie bis zur Schule. Dann gehen Sie bis zur nächsten Kreuzung. Dann gehen Sie am Café Brückenkante vorbei. Dann gehen Sie über die Brücke. Dann gehen Sie über die Straße. Dann gehen Sie am Fluss entlang. Dann sind Sie da."
      },
      {
        "instructions": [
          {
            "type": "TURN",
            "turn": "left"
          },
          {
            "type": "UNTIL",
            "target": "junction"
          },
          {
            "type": "TURN",
            "turn": "right"
          },
          {
            "type": "STRAIGHT"
          }
        ],
        "text": "Biegen Sie links ab. Danach gehen Sie bis zur nächsten Kreuzung. Dort biegen Sie rechts ab. Danach gehen Sie geradeaus."
      },
      {
        "instructions": [
          {
            "type": "UNTIL",
            "landmark": "central-station"
          },
          {
            "type": "PASS",
            "landmark": "bridge-cafe"
          },
          {
            "type": "TURN_AT",
            "landmark": "north-school",
            "side": "left"
          },
          {
            "type": "ARRIVE"
          }
        ],
        "text": "Gehen Sie bis zum Bahnhof. Dann gehen Sie am Café Brückenkante vorbei. Dort biegen Sie an der Schule links ab. Danach sind Sie da."
      }
    ],
    "gapFill": [
      {
        "instructions": [
          {
            "type": "TURN",
            "turn": "left"
          },
          {
            "type": "STRAIGHT"
          },
          {
            "type": "TAKE_NTH",
            "n": 2,
            "side": "left"
          },
          {
            "type": "TURN_AT",
            "landmark": "north-market",
            "side": "right"
          },
          {
            "type": "UNTIL",
            "landmark": "north-school"
          },
          {
            "type": "UNTIL",
            "target": "junction"
          },
          {
            "type": "PASS",
            "landmark": "bridge-cafe"
          },
          {
            "type": "CROSS",
            "kind": "bridge"
          },
          {
            "type": "ALONG",
            "feature": "river"
          },
          {
            "type": "ARRIVE"
          }
        ],
        "templates": [
          {
            "instructionType": "TURN",
            "prefix": "",
            "firstPartFormatted": "Biegen Sie links ab.",
            "parts": [
              {
                "type": "slot",
                "slotType": "turn",
                "value": "left",
                "rendered": "Biegen Sie links ab."
              }
            ]
          },
          {
            "instructionType": "STRAIGHT",
            "prefix": "Danach ",
            "firstPartFormatted": "gehen Sie geradeaus.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Gehen Sie geradeaus."
              }
            ]
          },
          {
            "instructionType": "TAKE_NTH",
            "prefix": "Dann ",
            "firstPartFormatted": "nehmen Sie die ",
            "parts": [
              {
                "type": "text",
                "text": "Nehmen Sie die "
              },
              {
                "type": "slot",
                "slotType": "ordinal",
                "value": 2,
                "rendered": "zweite"
              },
              {
                "type": "text",
                "text": " Straße "
              },
              {
                "type": "slot",
                "slotType": "side",
                "value": "left",
                "rendered": "links"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "TURN_AT",
            "prefix": "Dort ",
            "firstPartFormatted": "biegen Sie ",
            "parts": [
              {
                "type": "text",
                "text": "Biegen Sie "
              },
              {
                "type": "slot",
                "slotType": "landmark",
                "value": "north-market",
                "rendered": "am Markt"
              },
              {
                "type": "text",
                "text": " "
              },
              {
                "type": "slot",
                "slotType": "side",
                "value": "right",
                "rendered": "rechts"
              },
              {
                "type": "text",
                "text": " ab."
              }
            ]
          },
          {
            "instructionType": "UNTIL",
            "prefix": "Danach ",
            "firstPartFormatted": "gehen Sie bis ",
            "parts": [
              {
                "type": "text",
                "text": "Gehen Sie bis "
              },
              {
                "type": "slot",
                "slotType": "landmark",
                "value": "north-school",
                "rendered": "zur Schule"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "UNTIL",
            "prefix": "Dann ",
            "firstPartFormatted": "gehen Sie bis zur nächsten Kreuzung.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Gehen Sie bis zur nächsten Kreuzung."
              }
            ]
          },
          {
            "instructionType": "PASS",
            "prefix": "Dann ",
            "firstPartFormatted": "gehen Sie ",
            "parts": [
              {
                "type": "text",
                "text": "Gehen Sie "
              },
              {
                "type": "slot",
                "slotType": "landmark",
                "value": "bridge-cafe",
                "rendered": "am Café Brückenkante vorbei"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "CROSS",
            "prefix": "Dann ",
            "firstPartFormatted": "gehen Sie über ",
            "parts": [
              {
                "type": "text",
                "text": "Gehen Sie über "
              },
              {
                "type": "slot",
                "slotType": "crossing",
                "value": "bridge",
                "rendered": "die Brücke"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "ALONG",
            "prefix": "Dann ",
            "firstPartFormatted": "gehen Sie am Fluss entlang.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Gehen Sie am Fluss entlang."
              }
            ]
          },
          {
            "instructionType": "ARRIVE",
            "prefix": "Dann ",
            "firstPartFormatted": "sind Sie da.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Sie sind da."
              }
            ]
          }
        ]
      },
      {
        "instructions": [
          {
            "type": "TURN",
            "turn": "left"
          },
          {
            "type": "STRAIGHT"
          },
          {
            "type": "ARRIVE"
          }
        ],
        "templates": [
          {
            "instructionType": "TURN",
            "prefix": "",
            "firstPartFormatted": "Biegen Sie links ab.",
            "parts": [
              {
                "type": "slot",
                "slotType": "turn",
                "value": "left",
                "rendered": "Biegen Sie links ab."
              }
            ]
          },
          {
            "instructionType": "STRAIGHT",
            "prefix": "Danach ",
            "firstPartFormatted": "gehen Sie geradeaus.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Gehen Sie geradeaus."
              }
            ]
          },
          {
            "instructionType": "ARRIVE",
            "prefix": "Dann ",
            "firstPartFormatted": "sind Sie da.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Sie sind da."
              }
            ]
          }
        ]
      }
    ],
    "taskQuestion": [
      {
        "startId": "central-station",
        "destinationId": "north-school",
        "text": "Entschuldigung! Ich bin am Bahnhof. Wie komme ich zur Schule?"
      },
      {
        "startId": "north-school",
        "destinationId": "bridge-cafe",
        "text": "Entschuldigung! Ich bin an der Schule. Wie komme ich zum Café Brückenkante?"
      }
    ],
    "normalize": [
      {
        "text": "  STRASSE Ä Ö Ü ß  ",
        "normalized": "strasse ae ö ü ss"
      },
      {
        "text": "Gehen Sie BIS zum Bahnhof.",
        "normalized": "gehen sie bis zum bahnhof."
      }
    ]
  },
  "it": {
    "parse": [
      {
        "text": "È arrivato.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "ARRIVE"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Vada fino all'ospedale.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "UNTIL",
              "landmark": "hospital"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Prenda la seconda strada a sinistra.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "TAKE_NTH",
              "n": 2,
              "side": "left"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Giri a sinistra. È arrivato.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "TURN",
              "turn": "left"
            },
            {
              "type": "ARRIVE"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "E arrivato.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "ARRIVE"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "È arrivato. Giri a sinistra.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "ARRIVE_NOT_FINAL",
              "message": "“Arrivato” deve essere l’ultima istruzione.",
              "severity": "error"
            }
          ]
        }
      },
      {
        "text": "Vada fino al caffè.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "AMBIGUOUS_LANDMARK",
              "message": "Indichi il luogo con il suo nome proprio.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "vada fino al caffe"
            }
          ]
        }
      },
      {
        "text": "Vada fino al caffè Brückenkante.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "UNTIL",
              "landmark": "bridge-cafe"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Giri a sinistr.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "TYPO_SUGGESTION",
              "message": "Intendeva “Giri a sinistra.”?",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "giri a sinistr",
              "suggestion": "Giri a sinistra."
            }
          ]
        }
      },
      {
        "text": "Giro a sinistra.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "Questa frase non è stata riconosciuta.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "giro a sinistra"
            }
          ]
        }
      },
      {
        "text": "Per favore, giri a sinistra.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "TURN",
              "turn": "left"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Giri a sinistra per favore.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "Questa frase non è stata riconosciuta.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "giri a sinistra per favore"
            }
          ]
        }
      },
      {
        "text": "",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "EMPTY_DIRECTIONS",
              "message": "Scriva le indicazioni.",
              "severity": "error"
            }
          ]
        }
      },
      {
        "text": "Voli a sinistra.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "Questa frase non è stata riconosciuta.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "voli a sinistra"
            }
          ]
        }
      },
      {
        "text": "Continui dritto.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "STRAIGHT"
            }
          ],
          "diagnostics": []
        }
      },
      {
        "text": "Prosegui fino al prossimo incrocio.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "UNTIL",
              "target": "junction"
            }
          ],
          "diagnostics": [
            {
              "code": "INFORMAL_REGISTER",
              "message": "Ha usato la forma informale. Qui si usa il Lei.",
              "severity": "note",
              "clauseIndex": 0
            }
          ]
        }
      },
      {
        "text": "A destra, poi qualcosa di strano.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "Questa frase non è stata riconosciuta.",
              "severity": "error",
              "clauseIndex": 1,
              "clause": "qualcosa di strano"
            }
          ]
        }
      },
      {
        "text": "Prosegua.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "Questa frase non è stata riconosciuta.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "prosegua"
            }
          ]
        }
      },
      {
        "text": "A destra al prossimo semaforo.",
        "result": {
          "success": false,
          "instructions": [],
          "diagnostics": [
            {
              "code": "UNRECOGNIZED_TEXT",
              "message": "Questa frase non è stata riconosciuta.",
              "severity": "error",
              "clauseIndex": 0,
              "clause": "a destra al prossimo semaforo"
            }
          ]
        }
      },
      {
        "text": "Vada dritto e giri a destra al secondo incrocio. Poi vada sempre dritto fino allo zoo.",
        "result": {
          "success": true,
          "instructions": [
            {
              "type": "STRAIGHT"
            },
            {
              "type": "STRAIGHT"
            },
            {
              "type": "TURN",
              "turn": "right"
            },
            {
              "type": "UNTIL",
              "landmark": "zoo"
            }
          ],
          "diagnostics": []
        }
      }
    ],
    "render": [
      {
        "instructions": [
          {
            "type": "TURN",
            "turn": "left"
          },
          {
            "type": "TURN",
            "turn": "right"
          },
          {
            "type": "TURN",
            "turn": "around"
          },
          {
            "type": "STRAIGHT"
          },
          {
            "type": "TAKE_NTH",
            "n": 2,
            "side": "left"
          },
          {
            "type": "TURN_AT",
            "landmark": "north-market",
            "side": "right"
          },
          {
            "type": "UNTIL",
            "landmark": "north-school"
          },
          {
            "type": "UNTIL",
            "target": "junction"
          },
          {
            "type": "PASS",
            "landmark": "bridge-cafe"
          },
          {
            "type": "CROSS",
            "kind": "bridge"
          },
          {
            "type": "CROSS",
            "kind": "street"
          },
          {
            "type": "ALONG",
            "feature": "river"
          },
          {
            "type": "ARRIVE"
          }
        ],
        "text": "Giri a sinistra. Poi giri a destra. Poi torni indietro. Poi vada dritto. Poi prenda la seconda strada a sinistra. Poi giri a destra al mercato. Poi vada fino alla scuola. Poi vada fino al prossimo incrocio. Poi passi davanti al caffè Brückenkante. Poi attraversi il ponte. Poi attraversi la strada. Poi vada lungo il fiume. Poi è arrivato."
      },
      {
        "instructions": [
          {
            "type": "TURN",
            "turn": "left"
          },
          {
            "type": "UNTIL",
            "target": "junction"
          },
          {
            "type": "TURN",
            "turn": "right"
          },
          {
            "type": "STRAIGHT"
          }
        ],
        "text": "Giri a sinistra. Poi vada fino al prossimo incrocio. Poi giri a destra. Poi vada dritto."
      },
      {
        "instructions": [
          {
            "type": "UNTIL",
            "landmark": "central-station"
          },
          {
            "type": "PASS",
            "landmark": "bridge-cafe"
          },
          {
            "type": "TURN_AT",
            "landmark": "north-school",
            "side": "left"
          },
          {
            "type": "ARRIVE"
          }
        ],
        "text": "Vada fino alla stazione. Poi passi davanti al caffè Brückenkante. Poi giri a sinistra alla scuola. Poi è arrivato."
      }
    ],
    "gapFill": [
      {
        "instructions": [
          {
            "type": "TURN",
            "turn": "left"
          },
          {
            "type": "STRAIGHT"
          },
          {
            "type": "TAKE_NTH",
            "n": 2,
            "side": "left"
          },
          {
            "type": "TURN_AT",
            "landmark": "north-market",
            "side": "right"
          },
          {
            "type": "UNTIL",
            "landmark": "north-school"
          },
          {
            "type": "UNTIL",
            "target": "junction"
          },
          {
            "type": "PASS",
            "landmark": "bridge-cafe"
          },
          {
            "type": "CROSS",
            "kind": "bridge"
          },
          {
            "type": "ALONG",
            "feature": "river"
          },
          {
            "type": "ARRIVE"
          }
        ],
        "templates": [
          {
            "instructionType": "TURN",
            "prefix": "",
            "firstPartFormatted": "Giri a sinistra.",
            "parts": [
              {
                "type": "slot",
                "slotType": "turn",
                "value": "left",
                "rendered": "Giri a sinistra."
              }
            ]
          },
          {
            "instructionType": "STRAIGHT",
            "prefix": "Poi ",
            "firstPartFormatted": "vada dritto.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Vada dritto."
              }
            ]
          },
          {
            "instructionType": "TAKE_NTH",
            "prefix": "Poi ",
            "firstPartFormatted": "prenda la ",
            "parts": [
              {
                "type": "text",
                "text": "Prenda la "
              },
              {
                "type": "slot",
                "slotType": "ordinal",
                "value": 2,
                "rendered": "seconda"
              },
              {
                "type": "text",
                "text": " strada a "
              },
              {
                "type": "slot",
                "slotType": "side",
                "value": "left",
                "rendered": "sinistra"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "TURN_AT",
            "prefix": "Poi ",
            "firstPartFormatted": "giri a ",
            "parts": [
              {
                "type": "text",
                "text": "Giri a "
              },
              {
                "type": "slot",
                "slotType": "side",
                "value": "right",
                "rendered": "destra"
              },
              {
                "type": "text",
                "text": " "
              },
              {
                "type": "slot",
                "slotType": "landmark",
                "value": "north-market",
                "rendered": "al mercato"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "UNTIL",
            "prefix": "Poi ",
            "firstPartFormatted": "vada fino ",
            "parts": [
              {
                "type": "text",
                "text": "Vada fino "
              },
              {
                "type": "slot",
                "slotType": "landmark",
                "value": "north-school",
                "rendered": "alla scuola"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "UNTIL",
            "prefix": "Poi ",
            "firstPartFormatted": "vada fino al prossimo incrocio.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Vada fino al prossimo incrocio."
              }
            ]
          },
          {
            "instructionType": "PASS",
            "prefix": "Poi ",
            "firstPartFormatted": "passi davanti ",
            "parts": [
              {
                "type": "text",
                "text": "Passi davanti "
              },
              {
                "type": "slot",
                "slotType": "landmark",
                "value": "bridge-cafe",
                "rendered": "al caffè Brückenkante"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "CROSS",
            "prefix": "Poi ",
            "firstPartFormatted": "attraversi ",
            "parts": [
              {
                "type": "text",
                "text": "Attraversi "
              },
              {
                "type": "slot",
                "slotType": "crossing",
                "value": "bridge",
                "rendered": "il ponte"
              },
              {
                "type": "text",
                "text": "."
              }
            ]
          },
          {
            "instructionType": "ALONG",
            "prefix": "Poi ",
            "firstPartFormatted": "vada lungo il fiume.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Vada lungo il fiume."
              }
            ]
          },
          {
            "instructionType": "ARRIVE",
            "prefix": "Poi ",
            "firstPartFormatted": "è arrivato.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "È arrivato."
              }
            ]
          }
        ]
      },
      {
        "instructions": [
          {
            "type": "TURN",
            "turn": "left"
          },
          {
            "type": "STRAIGHT"
          },
          {
            "type": "ARRIVE"
          }
        ],
        "templates": [
          {
            "instructionType": "TURN",
            "prefix": "",
            "firstPartFormatted": "Giri a sinistra.",
            "parts": [
              {
                "type": "slot",
                "slotType": "turn",
                "value": "left",
                "rendered": "Giri a sinistra."
              }
            ]
          },
          {
            "instructionType": "STRAIGHT",
            "prefix": "Poi ",
            "firstPartFormatted": "vada dritto.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "Vada dritto."
              }
            ]
          },
          {
            "instructionType": "ARRIVE",
            "prefix": "Poi ",
            "firstPartFormatted": "è arrivato.",
            "parts": [
              {
                "type": "slot",
                "slotType": "command",
                "value": null,
                "rendered": "È arrivato."
              }
            ]
          }
        ]
      }
    ],
    "taskQuestion": [
      {
        "startId": "central-station",
        "destinationId": "north-school",
        "text": "Scusi! Sono alla stazione. Come arrivo alla scuola?"
      },
      {
        "startId": "north-school",
        "destinationId": "bridge-cafe",
        "text": "Scusi! Sono alla scuola. Come arrivo al caffè Brückenkante?"
      }
    ],
    "normalize": [
      {
        "text": "  STRADA È PERCHÉ  ",
        "normalized": "strada è perché"
      },
      {
        "text": "Giri a Sinitra.",
        "normalized": "giri a sinitra."
      }
    ]
  }
};
