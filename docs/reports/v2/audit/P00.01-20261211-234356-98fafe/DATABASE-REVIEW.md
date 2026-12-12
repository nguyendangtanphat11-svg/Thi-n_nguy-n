# DATABASE REVIEW - COMMUNITY CONNECT V2.0

- Owner: CHAT 01
- Phase: 00
- Task: P00.01
- Run: 20261211-234356-98fafe
- Time: 2026-12-11 23:43:56 +07:00
- Branch: main
- Commit: 484cef961e8fd8d91cd09b2a796e74a791ac1654
- Working tree before audit: DIRTY
- Status: STATIC EVIDENCE / REVIEW REQUIRED

## Prisma schema inventory

- Model declarations detected: 121
- Enum declarations detected: 72
- Migration SQL files detected: 0


### model administrative_areas | apps/backend/prisma/schema.prisma:10
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 11
- parent_id : BigInt? | @db.UnsignedBigInt | line 12
- code : String | @unique, @db.VarChar | line 13
- name : String | @db.VarChar | line 14
- area_type : String | @db.VarChar | line 15
- is_active : Boolean | @default | line 16
- created_at : DateTime | @default | line 17
- updated_at : DateTime | @default | line 18
- administrative_areas : administrative_areas? | @relation | line 19
- other_administrative_areas : administrative_areas[] | @relation | line 20
- area_coordinators : area_coordinators[] |  | line 21
- campaigns : campaigns[] |  | line 22
- community_groups : community_groups[] |  | line 23
- donation_resources : donation_resources[] |  | line 24
- incidents : incidents[] |  | line 25
- locations : locations[] |  | line 26
- organizations : organizations[] |  | line 27
- posts : posts[] |  | line 28
- support_requests : support_requests[] |  | line 29
- user_profiles : user_profiles[] |  | line 30
- volunteer_profiles : volunteer_profiles[] |  | line 31
- Model attribute: index | line 33

### model ai_classifications | apps/backend/prisma/schema.prisma:37
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 38
- post_id : BigInt? | @db.UnsignedBigInt | line 39
- comment_id : BigInt? | @db.UnsignedBigInt | line 40
- support_request_id : BigInt? | @db.UnsignedBigInt | line 41
- resource_id : BigInt? | @db.UnsignedBigInt | line 42
- campaign_id : BigInt? | @db.UnsignedBigInt | line 43
- model_name : String | @db.VarChar | line 44
- label : String | @db.VarChar | line 45
- risk_score : Decimal? | @db.Decimal | line 46
- result : Json? |  | line 47
- created_at : DateTime | @default | line 48
- posts : posts? | @relation | line 49
- comments : comments? | @relation | line 50
- support_requests : support_requests? | @relation | line 51
- donation_resources : donation_resources? | @relation | line 52
- campaigns : campaigns? | @relation | line 53
- Model attribute: index | line 55
- Model attribute: index | line 56
- Model attribute: index | line 57
- Model attribute: index | line 58
- Model attribute: index | line 59

### model ai_conversations | apps/backend/prisma/schema.prisma:62
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 63
- user_id : BigInt | @db.UnsignedBigInt | line 64
- title : String? | @db.VarChar | line 65
- deleted_at : DateTime? |  | line 66
- created_at : DateTime | @default | line 67
- users : users | @relation | line 68
- ai_messages : ai_messages[] |  | line 69
- Model attribute: index | line 71

### model ai_messages | apps/backend/prisma/schema.prisma:74
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 75
- conversation_id : BigInt | @db.UnsignedBigInt | line 76
- sender : ai_messages_sender |  | line 77
- content : String | @db.Text | line 78
- created_at : DateTime | @default | line 79
- ai_conversations : ai_conversations | @relation | line 80
- Model attribute: index | line 82

### model ai_suggestions | apps/backend/prisma/schema.prisma:85
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 86
- user_id : BigInt | @db.UnsignedBigInt | line 87
- suggestion_type : String | @db.VarChar | line 88
- result : Json |  | line 89
- expires_at : DateTime? |  | line 90
- created_at : DateTime | @default | line 91
- users : users | @relation | line 92
- Model attribute: index | line 94

### model appeal_reviews | apps/backend/prisma/schema.prisma:97
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 98
- appeal_id : BigInt | @db.UnsignedBigInt | line 99
- reviewer_id : BigInt | @db.UnsignedBigInt | line 100
- action : appeal_reviews_action |  | line 101
- note : String | @db.Text | line 102
- created_at : DateTime | @default | line 103
- appeals : appeals | @relation | line 104
- users : users | @relation | line 105
- Model attribute: index | line 107
- Model attribute: index | line 108

### model appeals | apps/backend/prisma/schema.prisma:112
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 113
- appellant_id : BigInt | @db.UnsignedBigInt | line 114
- audit_log_id : BigInt? | @db.UnsignedBigInt | line 115
- moderation_log_id : BigInt? | @db.UnsignedBigInt | line 116
- message_report_id : BigInt? | @db.UnsignedBigInt | line 117
- reason : String | @db.Text | line 118
- status : appeals_status | @default | line 119
- created_at : DateTime | @default | line 120
- updated_at : DateTime | @default | line 121
- appeal_reviews : appeal_reviews[] |  | line 122
- users : users | @relation | line 123
- audit_logs : audit_logs? | @relation | line 124
- moderation_logs : moderation_logs? | @relation | line 125
- message_reports : message_reports? | @relation | line 126
- Model attribute: unique | line 128
- Model attribute: unique | line 129
- Model attribute: unique | line 130
- Model attribute: index | line 131
- Model attribute: index | line 132
- Model attribute: index | line 133
- Model attribute: index | line 134

### model area_coordinators | apps/backend/prisma/schema.prisma:138
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 139
- area_id : BigInt | @db.UnsignedBigInt | line 140
- user_id : BigInt | @db.UnsignedBigInt | line 141
- assigned_by : BigInt | @db.UnsignedBigInt | line 142
- status : area_coordinators_status | @default | line 143
- starts_at : DateTime | @default | line 144
- expires_at : DateTime? |  | line 145
- created_at : DateTime | @default | line 146
- updated_at : DateTime | @default | line 147
- administrative_areas : administrative_areas | @relation | line 148
- users_area_coordinators_user_idTousers : users | @relation | line 149
- users_area_coordinators_assigned_byTousers : users | @relation | line 150
- Model attribute: unique | line 152
- Model attribute: index | line 153
- Model attribute: index | line 154

### model audit_logs | apps/backend/prisma/schema.prisma:157
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 158
- actor_id : BigInt? | @db.UnsignedBigInt | line 159
- action : String | @db.VarChar | line 160
- entity_type : String | @db.VarChar | line 161
- entity_id : BigInt? | @db.UnsignedBigInt | line 162
- details : Json? |  | line 163
- created_at : DateTime | @default | line 164
- appeals : appeals[] |  | line 165
- users : users? | @relation | line 166
- Model attribute: index | line 168
- Model attribute: index | line 169

### model auth_tokens | apps/backend/prisma/schema.prisma:172
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 173
- user_id : BigInt | @db.UnsignedBigInt | line 174
- token_hash : String | @unique, @db.Char | line 175
- token_type : auth_tokens_token_type |  | line 176
- expires_at : DateTime |  | line 177
- used_at : DateTime? |  | line 178
- revoked_at : DateTime? |  | line 179
- created_at : DateTime | @default | line 180
- users : users | @relation | line 181
- Model attribute: index | line 183

### model campaign_categories | apps/backend/prisma/schema.prisma:186
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 187
- name : String | @unique, @db.VarChar | line 188
- description : String? | @db.Text | line 189
- is_active : Boolean | @default | line 190
- created_at : DateTime | @default | line 191
- campaigns : campaigns[] |  | line 192

### model campaign_members | apps/backend/prisma/schema.prisma:195
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 196
- campaign_id : BigInt | @db.UnsignedBigInt | line 197
- user_id : BigInt | @db.UnsignedBigInt | line 198
- status : String | @default, @db.VarChar | line 199
- created_at : DateTime | @default | line 200
- campaigns : campaigns | @relation | line 201
- users : users | @relation | line 202
- Model attribute: unique | line 204
- Model attribute: index | line 205

### model campaign_reports | apps/backend/prisma/schema.prisma:208
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 209
- campaign_id : BigInt | @db.UnsignedBigInt | line 210
- author_id : BigInt | @db.UnsignedBigInt | line 211
- content : String | @db.Text | line 212
- media_id : BigInt? | @db.UnsignedBigInt | line 213
- created_at : DateTime | @default | line 214
- campaigns : campaigns | @relation | line 215
- users : users | @relation | line 216
- media_files : media_files? | @relation | line 217
- Model attribute: index | line 219
- Model attribute: index | line 220
- Model attribute: index | line 221

### model campaign_updates | apps/backend/prisma/schema.prisma:224
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 225
- campaign_id : BigInt | @db.UnsignedBigInt | line 226
- author_id : BigInt | @db.UnsignedBigInt | line 227
- content : String | @db.Text | line 228
- media_id : BigInt? | @db.UnsignedBigInt | line 229
- created_at : DateTime | @default | line 230
- campaigns : campaigns | @relation | line 231
- users : users | @relation | line 232
- media_files : media_files? | @relation | line 233
- Model attribute: index | line 235
- Model attribute: index | line 236
- Model attribute: index | line 237

### model campaign_verifications | apps/backend/prisma/schema.prisma:240
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 241
- campaign_id : BigInt | @db.UnsignedBigInt | line 242
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 243
- status : String | @default, @db.VarChar | line 244
- review_note : String? | @db.Text | line 245
- reviewed_at : DateTime? |  | line 246
- expires_at : DateTime? |  | line 247
- created_at : DateTime | @default | line 248
- campaigns : campaigns | @relation | line 249
- users : users? | @relation | line 250
- verification_documents : verification_documents[] |  | line 251
- Model attribute: index | line 253
- Model attribute: index | line 254

### model campaigns | apps/backend/prisma/schema.prisma:258
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 259
- organization_id : BigInt | @db.UnsignedBigInt | line 260
- category_id : BigInt | @db.UnsignedBigInt | line 261
- title : String | @db.VarChar | line 262
- description : String | @db.Text | line 263
- goal : String? | @db.Text | line 264
- address : String? | @db.VarChar | line 265
- area_id : BigInt? | @db.UnsignedBigInt | line 266
- starts_at : DateTime |  | line 267
- ends_at : DateTime |  | line 268
- status : String | @default, @db.VarChar | line 269
- created_at : DateTime | @default | line 270
- updated_at : DateTime | @default | line 271
- ai_classifications : ai_classifications[] |  | line 272
- campaign_contribution_config : campaign_contribution_config? |  | line 273
- campaign_demo_donations : campaign_demo_donations[] |  | line 274
- campaign_demo_expenses : campaign_demo_expenses[] |  | line 275
- campaign_demo_referrals : campaign_demo_referrals[] |  | line 276
- campaign_demo_volunteers : campaign_demo_volunteers[] |  | line 277
- campaign_media : campaign_media[] |  | line 278
- campaign_members : campaign_members[] |  | line 279
- campaign_reports : campaign_reports[] |  | line 280
- campaign_updates : campaign_updates[] |  | line 281
- campaign_verifications : campaign_verifications[] |  | line 282
- organizations : organizations | @relation | line 283
- campaign_categories : campaign_categories | @relation | line 284
- administrative_areas : administrative_areas? | @relation | line 285
- moderation_logs : moderation_logs[] |  | line 286
- reports : reports[] |  | line 287
- volunteer_tasks : volunteer_tasks[] |  | line 288
- Model attribute: index | line 290
- Model attribute: index | line 291
- Model attribute: index | line 292

### model comments | apps/backend/prisma/schema.prisma:295
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 296
- post_id : BigInt | @db.UnsignedBigInt | line 297
- author_id : BigInt | @db.UnsignedBigInt | line 298
- parent_id : BigInt? | @db.UnsignedBigInt | line 299
- content : String | @db.Text | line 300
- status : String | @default, @db.VarChar | line 301
- deleted_at : DateTime? |  | line 302
- created_at : DateTime | @default | line 303
- ai_classifications : ai_classifications[] |  | line 304
- posts : posts | @relation | line 305
- users : users | @relation | line 306
- comments : comments? | @relation | line 307
- other_comments : comments[] | @relation | line 308
- group_content_reports : group_content_reports[] |  | line 309
- moderation_logs : moderation_logs[] |  | line 310
- reports : reports[] |  | line 311
- Model attribute: index | line 313
- Model attribute: index | line 314
- Model attribute: index | line 315

### model conversation_members | apps/backend/prisma/schema.prisma:319
- conversation_id : BigInt | @db.UnsignedBigInt | line 320
- user_id : BigInt | @db.UnsignedBigInt | line 321
- member_role : conversation_members_member_role | @default | line 322
- joined_at : DateTime | @default | line 323
- left_at : DateTime? |  | line 324
- last_read_at : DateTime? |  | line 325
- muted_until : DateTime? |  | line 326
- aid_agreements_aid_agreements_conversation_id_applicant_idToconversation_members : aid_agreements[] | @relation | line 327
- aid_agreements_aid_agreements_conversation_id_owner_idToconversation_members : aid_agreements[] | @relation | line 328
- conversation_member_preferences : conversation_member_preferences? |  | line 329
- conversations : conversations | @relation | line 330
- users : users | @relation | line 331
- direct_conversation_pairs_direct_conversation_pairs_conversation_id_user_high_idToconversation_members : direct_conversation_pairs? | @relation | line 332
- direct_conversation_pairs_direct_conversation_pairs_conversation_id_user_low_idToconversation_members : direct_conversation_pairs? | @relation | line 333
- message_reactions : message_reactions[] |  | line 334
- message_reports : message_reports[] |  | line 335
- message_user_visibility : message_user_visibility[] |  | line 336
- messages : messages[] |  | line 337
- Model attribute: id | line 339
- Model attribute: index | line 340

### model conversations | apps/backend/prisma/schema.prisma:344
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 345
- created_by : BigInt | @db.UnsignedBigInt | line 346
- type : conversations_type | @default | line 347
- title : String? | @db.VarChar | line 348
- support_request_id : BigInt? | @db.UnsignedBigInt | line 349
- resource_request_id : BigInt? | @db.UnsignedBigInt | line 350
- handover_id : BigInt? | @db.UnsignedBigInt | line 351
- status : conversations_status | @default | line 352
- created_at : DateTime | @default | line 353
- updated_at : DateTime | @default | line 354
- conversation_members : conversation_members[] |  | line 355
- users : users | @relation | line 356
- support_requests : support_requests? | @relation | line 357
- resource_requests : resource_requests? | @relation | line 358
- resource_handovers : resource_handovers? | @relation | line 359
- messenger_conversations : messenger_conversations? |  | line 360
- Model attribute: index | line 362
- Model attribute: index | line 363
- Model attribute: index | line 364
- Model attribute: index | line 365

### model donation_resources | apps/backend/prisma/schema.prisma:369
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 370
- donor_id : BigInt | @db.UnsignedBigInt | line 371
- organization_id : BigInt? | @db.UnsignedBigInt | line 372
- sponsor_id : BigInt? | @db.UnsignedBigInt | line 373
- category_id : BigInt | @db.UnsignedBigInt | line 374
- area_id : BigInt? | @db.UnsignedBigInt | line 375
- name : String | @db.VarChar | line 376
- description : String? | @db.Text | line 377
- condition_note : String? | @db.VarChar | line 378
- unit : String | @db.VarChar | line 379
- quantity_total : Decimal | @db.Decimal | line 380
- quantity_reserved : Decimal | @default, @db.Decimal | line 381
- quantity_delivered : Decimal | @default, @db.Decimal | line 382
- private_pickup_address : String? | @db.VarChar | line 383
- available_until : DateTime? |  | line 384
- status : String | @default, @db.VarChar | line 385
- created_at : DateTime | @default | line 386
- updated_at : DateTime | @default | line 387
- workflow_version : Int | @default, @db.UnsignedTinyInt | line 388
- ai_classifications : ai_classifications[] |  | line 389
- aid_social_interactions : aid_social_interactions[] |  | line 390
- users : users | @relation | line 391
- organizations : organizations? | @relation | line 392
- sponsor_profiles : sponsor_profiles? | @relation | line 393
- resource_categories : resource_categories | @relation | line 394
- administrative_areas : administrative_areas? | @relation | line 395
- handover_items : handover_items[] |  | line 396
- moderation_logs : moderation_logs[] |  | line 397
- reports : reports[] |  | line 398
- resource_history : resource_history[] |  | line 399
- resource_images : resource_images[] |  | line 400
- resource_package_items : resource_package_items[] |  | line 401
- resource_requests : resource_requests[] |  | line 402
- Model attribute: index | line 404
- Model attribute: index | line 405
- Model attribute: index | line 406
- Model attribute: index | line 407
- Model attribute: index | line 408

### model follows | apps/backend/prisma/schema.prisma:412
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 413
- follower_id : BigInt | @db.UnsignedBigInt | line 414
- followed_id : BigInt | @db.UnsignedBigInt | line 415
- created_at : DateTime | @default | line 416
- users_follows_follower_idTousers : users | @relation | line 417
- users_follows_followed_idTousers : users | @relation | line 418
- Model attribute: unique | line 420
- Model attribute: index | line 421

### model handover_appointments | apps/backend/prisma/schema.prisma:425
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 426
- handover_id : BigInt | @db.UnsignedBigInt | line 427
- proposed_by : BigInt | @db.UnsignedBigInt | line 428
- location_id : BigInt? | @db.UnsignedBigInt | line 429
- private_address : String? | @db.VarChar | line 430
- starts_at : DateTime |  | line 431
- ends_at : DateTime |  | line 432
- note : String? | @db.Text | line 433
- status : handover_appointments_status | @default | line 434
- active_handover_id : BigInt? | @unique, @db.UnsignedBigInt | line 435
- created_at : DateTime | @default | line 436
- updated_at : DateTime | @default | line 437
- resource_handovers : resource_handovers | @relation | line 438
- users : users | @relation | line 439
- locations : locations? | @relation | line 440
- Model attribute: index | line 442
- Model attribute: index | line 443
- Model attribute: index | line 444

### model handover_confirmations | apps/backend/prisma/schema.prisma:447
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 448
- handover_id : BigInt | @db.UnsignedBigInt | line 449
- user_id : BigInt | @db.UnsignedBigInt | line 450
- participant_role : handover_confirmations_participant_role |  | line 451
- decision : handover_confirmations_decision |  | line 452
- note : String? | @db.Text | line 453
- confirmed_at : DateTime | @default | line 454
- resource_handovers : resource_handovers | @relation | line 455
- users : users | @relation | line 456
- Model attribute: unique | line 458
- Model attribute: unique | line 459
- Model attribute: index | line 460

### model handover_items | apps/backend/prisma/schema.prisma:464
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 465
- handover_id : BigInt | @db.UnsignedBigInt | line 466
- support_pledge_item_id : BigInt? | @db.UnsignedBigInt | line 467
- resource_id : BigInt? | @db.UnsignedBigInt | line 468
- item_name : String | @db.VarChar | line 469
- unit : String | @db.VarChar | line 470
- quantity_expected : Decimal | @db.Decimal | line 471
- quantity_actual : Decimal? | @db.Decimal | line 472
- condition_note : String? | @db.Text | line 473
- created_at : DateTime | @default | line 474
- updated_at : DateTime | @default | line 475
- resource_handovers : resource_handovers | @relation | line 476
- support_pledge_items : support_pledge_items? | @relation | line 477
- donation_resources : donation_resources? | @relation | line 478
- Model attribute: unique | line 480
- Model attribute: unique | line 481
- Model attribute: index | line 482
- Model attribute: index | line 483

### model handover_media | apps/backend/prisma/schema.prisma:486
- handover_id : BigInt | @db.UnsignedBigInt | line 487
- media_id : BigInt | @db.UnsignedBigInt | line 488
- purpose : handover_media_purpose | @default | line 489
- created_at : DateTime | @default | line 490
- resource_handovers : resource_handovers | @relation | line 491
- media_files : media_files | @relation | line 492
- Model attribute: id | line 494
- Model attribute: index | line 495

### model incident_categories | apps/backend/prisma/schema.prisma:498
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 499
- code : String | @unique, @db.VarChar | line 500
- name : String | @db.VarChar | line 501
- is_active : Boolean | @default | line 502
- created_at : DateTime | @default | line 503
- incidents : incidents[] |  | line 504

### model incident_confirmations | apps/backend/prisma/schema.prisma:507
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 508
- incident_id : BigInt | @db.UnsignedBigInt | line 509
- user_id : BigInt | @db.UnsignedBigInt | line 510
- verdict : incident_confirmations_verdict |  | line 511
- note : String? | @db.Text | line 512
- created_at : DateTime | @default | line 513
- updated_at : DateTime | @default | line 514
- incidents : incidents | @relation | line 515
- users : users | @relation | line 516
- Model attribute: unique | line 518
- Model attribute: index | line 519

### model incident_media | apps/backend/prisma/schema.prisma:522
- incident_id : BigInt | @db.UnsignedBigInt | line 523
- media_id : BigInt | @db.UnsignedBigInt | line 524
- sort_order : Int | @default, @db.UnsignedSmallInt | line 525
- created_at : DateTime | @default | line 526
- incidents : incidents | @relation | line 527
- media_files : media_files | @relation | line 528
- Model attribute: id | line 530
- Model attribute: index | line 531

### model incident_updates | apps/backend/prisma/schema.prisma:534
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 535
- incident_id : BigInt | @db.UnsignedBigInt | line 536
- author_id : BigInt | @db.UnsignedBigInt | line 537
- content : String | @db.Text | line 538
- status_after : incident_updates_status_after? |  | line 539
- media_id : BigInt? | @db.UnsignedBigInt | line 540
- created_at : DateTime | @default | line 541
- incidents : incidents | @relation | line 542
- users : users | @relation | line 543
- media_files : media_files? | @relation | line 544
- Model attribute: index | line 546
- Model attribute: index | line 547
- Model attribute: index | line 548

### model incidents | apps/backend/prisma/schema.prisma:552
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 553
- reporter_id : BigInt | @db.UnsignedBigInt | line 554
- category_id : BigInt | @db.UnsignedBigInt | line 555
- area_id : BigInt | @db.UnsignedBigInt | line 556
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 557
- title : String | @db.VarChar | line 558
- description : String | @db.Text | line 559
- severity : incidents_severity | @default | line 560
- latitude : Decimal? | @db.Decimal | line 561
- longitude : Decimal? | @db.Decimal | line 562
- public_radius_m : Int | @default, @db.UnsignedInt | line 563
- public_landmark : String? | @db.VarChar | line 564
- is_anonymous : Boolean | @default | line 565
- observed_at : DateTime |  | line 566
- status : incidents_status | @default | line 567
- review_note : String? | @db.Text | line 568
- reviewed_at : DateTime? |  | line 569
- resolved_at : DateTime? |  | line 570
- expires_at : DateTime? |  | line 571
- created_at : DateTime | @default | line 572
- updated_at : DateTime | @default | line 573
- incident_confirmations : incident_confirmations[] |  | line 574
- incident_media : incident_media[] |  | line 575
- incident_updates : incident_updates[] |  | line 576
- users_incidents_reporter_idTousers : users | @relation | line 577
- incident_categories : incident_categories | @relation | line 578
- administrative_areas : administrative_areas | @relation | line 579
- users_incidents_reviewed_byTousers : users? | @relation | line 580
- Model attribute: index | line 582
- Model attribute: index | line 583
- Model attribute: index | line 584
- Model attribute: index | line 585
- Model attribute: index | line 586

### model location_categories | apps/backend/prisma/schema.prisma:589
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 590
- name : String | @unique, @db.VarChar | line 591
- description : String? | @db.Text | line 592
- is_active : Boolean | @default | line 593
- created_at : DateTime | @default | line 594
- location_suggestions : location_suggestions[] |  | line 595
- locations : locations[] |  | line 596

### model location_reports | apps/backend/prisma/schema.prisma:599
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 600
- location_id : BigInt | @db.UnsignedBigInt | line 601
- reporter_id : BigInt | @db.UnsignedBigInt | line 602
- reason : String | @db.Text | line 603
- status : String | @default, @db.VarChar | line 604
- created_at : DateTime | @default | line 605
- locations : locations | @relation | line 606
- users : users | @relation | line 607
- Model attribute: index | line 609
- Model attribute: index | line 610

### model location_suggestions | apps/backend/prisma/schema.prisma:613
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 614
- submitted_by : BigInt | @db.UnsignedBigInt | line 615
- location_id : BigInt? | @db.UnsignedBigInt | line 616
- category_id : BigInt | @db.UnsignedBigInt | line 617
- proposed_data : Json |  | line 618
- status : String | @default, @db.VarChar | line 619
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 620
- created_at : DateTime | @default | line 621
- users_location_suggestions_submitted_byTousers : users | @relation | line 622
- locations : locations? | @relation | line 623
- location_categories : location_categories | @relation | line 624
- users_location_suggestions_reviewed_byTousers : users? | @relation | line 625
- Model attribute: index | line 627
- Model attribute: index | line 628
- Model attribute: index | line 629
- Model attribute: index | line 630

### model location_verifications | apps/backend/prisma/schema.prisma:633
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 634
- location_id : BigInt | @db.UnsignedBigInt | line 635
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 636
- status : String | @default, @db.VarChar | line 637
- review_note : String? | @db.Text | line 638
- reviewed_at : DateTime? |  | line 639
- expires_at : DateTime? |  | line 640
- created_at : DateTime | @default | line 641
- locations : locations | @relation | line 642
- users : users? | @relation | line 643
- Model attribute: index | line 645
- Model attribute: index | line 646

### model locations | apps/backend/prisma/schema.prisma:650
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 651
- category_id : BigInt | @db.UnsignedBigInt | line 652
- area_id : BigInt? | @db.UnsignedBigInt | line 653
- organization_id : BigInt? | @db.UnsignedBigInt | line 654
- created_by : BigInt | @db.UnsignedBigInt | line 655
- name : String | @db.VarChar | line 656
- address : String | @db.VarChar | line 657
- latitude : Decimal | @db.Decimal | line 658
- longitude : Decimal | @db.Decimal | line 659
- contact_phone : String? | @db.VarChar | line 660
- opening_hours : String? | @db.Text | line 661
- description : String? | @db.Text | line 662
- media_id : BigInt? | @db.UnsignedBigInt | line 663
- status : String | @default, @db.VarChar | line 664
- created_at : DateTime | @default | line 665
- updated_at : DateTime | @default | line 666
- handover_appointments : handover_appointments[] |  | line 667
- location_reports : location_reports[] |  | line 668
- location_suggestions : location_suggestions[] |  | line 669
- location_verifications : location_verifications[] |  | line 670
- location_categories : location_categories | @relation | line 671
- administrative_areas : administrative_areas? | @relation | line 672
- organizations : organizations? | @relation | line 673
- users : users | @relation | line 674
- media_files : media_files? | @relation | line 675
- support_pledges : support_pledges[] |  | line 676
- Model attribute: index | line 678
- Model attribute: index | line 679
- Model attribute: index | line 680
- Model attribute: index | line 681
- Model attribute: index | line 682

### model media_files | apps/backend/prisma/schema.prisma:685
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 686
- uploaded_by : BigInt | @db.UnsignedBigInt | line 687
- original_name : String | @db.VarChar | line 688
- storage_key : String | @unique, @db.VarChar | line 689
- storage_provider : String | @db.VarChar | line 690
- mime_type : String | @db.VarChar | line 691
- file_size : BigInt | @db.UnsignedBigInt | line 692
- visibility : media_files_visibility | @default | line 693
- status : String | @default, @db.VarChar | line 694
- deleted_at : DateTime? |  | line 695
- created_at : DateTime | @default | line 696
- campaign_media : campaign_media? |  | line 697
- campaign_reports : campaign_reports[] |  | line 698
- campaign_updates : campaign_updates[] |  | line 699
- community_groups_community_groups_avatar_idTomedia_files : community_groups[] | @relation | line 700
- community_groups_community_groups_cover_idTomedia_files : community_groups[] | @relation | line 701
- handover_media : handover_media[] |  | line 702
- incident_media : incident_media[] |  | line 703
- incident_updates : incident_updates[] |  | line 704
- locations : locations[] |  | line 705
- users : users | @relation | line 706
- message_attachments : message_attachments[] |  | line 707
- organizations_organizations_logo_idTomedia_files : organizations[] | @relation | line 708
- organizations_organizations_cover_idTomedia_files : organizations[] | @relation | line 709
- post_media : post_media[] |  | line 710
- resource_images : resource_images[] |  | line 711
- support_request_media : support_request_media[] |  | line 712
- support_requests : support_requests[] |  | line 713
- support_updates : support_updates[] |  | line 714
- user_profiles_user_profiles_avatar_idTomedia_files : user_profiles[] | @relation | line 715
- user_profiles_user_profiles_cover_idTomedia_files : user_profiles[] | @relation | line 716
- verification_documents : verification_documents[] |  | line 717
- volunteer_task_updates : volunteer_task_updates[] |  | line 718
- Model attribute: index | line 720

### model message_attachments | apps/backend/prisma/schema.prisma:723
- message_id : BigInt | @db.UnsignedBigInt | line 724
- media_id : BigInt | @db.UnsignedBigInt | line 725
- created_at : DateTime | @default | line 726
- messages : messages | @relation | line 727
- media_files : media_files | @relation | line 728
- Model attribute: id | line 730
- Model attribute: index | line 731

### model message_reports | apps/backend/prisma/schema.prisma:734
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 735
- message_id : BigInt | @db.UnsignedBigInt | line 736
- conversation_id : BigInt | @db.UnsignedBigInt | line 737
- reporter_id : BigInt | @db.UnsignedBigInt | line 738
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 739
- reason : String | @db.Text | line 740
- status : message_reports_status | @default | line 741
- review_note : String? | @db.Text | line 742
- reviewed_at : DateTime? |  | line 743
- created_at : DateTime | @default | line 744
- appeals : appeals[] |  | line 745
- messages : messages | @relation | line 746
- conversation_members : conversation_members | @relation | line 747
- users : users? | @relation | line 748
- Model attribute: unique | line 750
- Model attribute: index | line 751
- Model attribute: index | line 752
- Model attribute: index | line 753
- Model attribute: index | line 754

### model messages | apps/backend/prisma/schema.prisma:758
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 759
- conversation_id : BigInt | @db.UnsignedBigInt | line 760
- sender_id : BigInt | @db.UnsignedBigInt | line 761
- message_type : messages_message_type | @default | line 762
- content : String? | @db.Text | line 763
- reply_to_id : BigInt? | @db.UnsignedBigInt | line 764
- edited_at : DateTime? |  | line 765
- deleted_at : DateTime? |  | line 766
- created_at : DateTime | @default | line 767
- message_attachments : message_attachments[] |  | line 768
- message_reactions : message_reactions[] |  | line 769
- message_reports : message_reports[] |  | line 770
- message_user_visibility : message_user_visibility[] |  | line 771
- conversation_members : conversation_members | @relation | line 772
- messages : messages? | @relation | line 773
- other_messages : messages[] | @relation | line 774
- Model attribute: unique | line 776
- Model attribute: index | line 777
- Model attribute: index | line 778
- Model attribute: index | line 779

### model moderation_logs | apps/backend/prisma/schema.prisma:783
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 784
- moderator_id : BigInt | @db.UnsignedBigInt | line 785
- report_id : BigInt? | @db.UnsignedBigInt | line 786
- post_id : BigInt? | @db.UnsignedBigInt | line 787
- comment_id : BigInt? | @db.UnsignedBigInt | line 788
- support_request_id : BigInt? | @db.UnsignedBigInt | line 789
- resource_id : BigInt? | @db.UnsignedBigInt | line 790
- campaign_id : BigInt? | @db.UnsignedBigInt | line 791
- action : String | @db.VarChar | line 792
- reason : String? | @db.Text | line 793
- created_at : DateTime | @default | line 794
- appeals : appeals[] |  | line 795
- users : users | @relation | line 796
- reports : reports? | @relation | line 797
- posts : posts? | @relation | line 798
- comments : comments? | @relation | line 799
- support_requests : support_requests? | @relation | line 800
- donation_resources : donation_resources? | @relation | line 801
- campaigns : campaigns? | @relation | line 802
- Model attribute: index | line 804
- Model attribute: index | line 805
- Model attribute: index | line 806
- Model attribute: index | line 807
- Model attribute: index | line 808
- Model attribute: index | line 809
- Model attribute: index | line 810

### model notification_settings | apps/backend/prisma/schema.prisma:813
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 814
- user_id : BigInt | @unique, @db.UnsignedBigInt | line 815
- email_enabled : Boolean | @default | line 816
- push_enabled : Boolean | @default | line 817
- in_app_enabled : Boolean | @default | line 818
- created_at : DateTime | @default | line 819
- users : users | @relation | line 820

### model notifications | apps/backend/prisma/schema.prisma:823
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 824
- user_id : BigInt | @db.UnsignedBigInt | line 825
- type : String | @db.VarChar | line 826
- title : String | @db.VarChar | line 827
- body : String? | @db.Text | line 828
- payload : Json? |  | line 829
- read_at : DateTime? |  | line 830
- created_at : DateTime | @default | line 831
- users : users | @relation | line 832
- Model attribute: index | line 834

### model organization_members | apps/backend/prisma/schema.prisma:837
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 838
- organization_id : BigInt | @db.UnsignedBigInt | line 839
- user_id : BigInt | @db.UnsignedBigInt | line 840
- member_role : organization_members_member_role | @default | line 841
- status : String | @default, @db.VarChar | line 842
- created_at : DateTime | @default | line 843
- organizations : organizations | @relation | line 844
- users : users | @relation | line 845
- Model attribute: unique | line 847
- Model attribute: index | line 848

### model organization_verifications | apps/backend/prisma/schema.prisma:851
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 852
- organization_id : BigInt | @db.UnsignedBigInt | line 853
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 854
- status : String | @default, @db.VarChar | line 855
- review_note : String? | @db.Text | line 856
- reviewed_at : DateTime? |  | line 857
- expires_at : DateTime? |  | line 858
- created_at : DateTime | @default | line 859
- organizations : organizations | @relation | line 860
- users : users? | @relation | line 861
- verification_documents : verification_documents[] |  | line 862
- Model attribute: index | line 864
- Model attribute: index | line 865

### model organizations | apps/backend/prisma/schema.prisma:868
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 869
- created_by : BigInt | @db.UnsignedBigInt | line 870
- name : String | @db.VarChar | line 871
- description : String? | @db.Text | line 872
- address : String? | @db.VarChar | line 873
- contact_email : String? | @db.VarChar | line 874
- contact_phone : String? | @db.VarChar | line 875
- logo_id : BigInt? | @db.UnsignedBigInt | line 876
- cover_id : BigInt? | @db.UnsignedBigInt | line 877
- area_id : BigInt? | @db.UnsignedBigInt | line 878
- status : String | @default, @db.VarChar | line 879
- created_at : DateTime | @default | line 880
- updated_at : DateTime | @default | line 881
- campaigns : campaigns[] |  | line 882
- donation_resources : donation_resources[] |  | line 883
- locations : locations[] |  | line 884
- organization_followers : organization_followers[] |  | line 885
- organization_members : organization_members[] |  | line 886
- organization_verifications : organization_verifications[] |  | line 887
- users : users | @relation | line 888
- media_files_organizations_logo_idTomedia_files : media_files? | @relation | line 889
- media_files_organizations_cover_idTomedia_files : media_files? | @relation | line 890
- administrative_areas : administrative_areas? | @relation | line 891
- posts : posts[] |  | line 892
- support_assignments : support_assignments[] |  | line 893
- support_pledges : support_pledges[] |  | line 894
- volunteer_tasks : volunteer_tasks[] |  | line 895
- Model attribute: index | line 897
- Model attribute: index | line 898
- Model attribute: index | line 899
- Model attribute: index | line 900

### model permissions | apps/backend/prisma/schema.prisma:903
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 904
- code : String | @unique, @db.VarChar | line 905
- name : String | @db.VarChar | line 906
- module : String | @db.VarChar | line 907
- description : String? | @db.VarChar | line 908
- created_at : DateTime | @default | line 909
- role_permissions : role_permissions[] |  | line 910

### model post_categories | apps/backend/prisma/schema.prisma:913
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 914
- name : String | @unique, @db.VarChar | line 915
- description : String? | @db.Text | line 916
- is_active : Boolean | @default | line 917
- created_at : DateTime | @default | line 918
- posts : posts[] |  | line 919

### model post_likes | apps/backend/prisma/schema.prisma:922
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 923
- post_id : BigInt | @db.UnsignedBigInt | line 924
- user_id : BigInt | @db.UnsignedBigInt | line 925
- created_at : DateTime | @default | line 926
- posts : posts | @relation | line 927
- users : users | @relation | line 928
- Model attribute: unique | line 930
- Model attribute: index | line 931

### model post_media | apps/backend/prisma/schema.prisma:934
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 935
- post_id : BigInt | @db.UnsignedBigInt | line 936
- media_id : BigInt | @db.UnsignedBigInt | line 937
- sort_order : Int | @default, @db.UnsignedInt | line 938
- created_at : DateTime | @default | line 939
- posts : posts | @relation | line 940
- media_files : media_files | @relation | line 941
- Model attribute: unique | line 943
- Model attribute: index | line 944

### model post_saves | apps/backend/prisma/schema.prisma:947
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 948
- post_id : BigInt | @db.UnsignedBigInt | line 949
- user_id : BigInt | @db.UnsignedBigInt | line 950
- created_at : DateTime | @default | line 951
- posts : posts | @relation | line 952
- users : users | @relation | line 953
- Model attribute: unique | line 955
- Model attribute: index | line 956

### model post_shares | apps/backend/prisma/schema.prisma:959
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 960
- post_id : BigInt | @db.UnsignedBigInt | line 961
- user_id : BigInt | @db.UnsignedBigInt | line 962
- caption : String? | @db.Text | line 963
- created_at : DateTime | @default | line 964
- posts : posts | @relation | line 965
- users : users | @relation | line 966
- Model attribute: index | line 968
- Model attribute: index | line 969

### model posts | apps/backend/prisma/schema.prisma:972
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 973
- author_id : BigInt | @db.UnsignedBigInt | line 974
- organization_id : BigInt? | @db.UnsignedBigInt | line 975
- group_id : BigInt? | @db.UnsignedBigInt | line 976
- category_id : BigInt | @db.UnsignedBigInt | line 977
- title : String | @db.VarChar | line 978
- content : String | @db.Text | line 979
- area_id : BigInt? | @db.UnsignedBigInt | line 980
- status : String | @default, @db.VarChar | line 981
- deleted_at : DateTime? |  | line 982
- created_at : DateTime | @default | line 983
- updated_at : DateTime | @default | line 984
- shared_post_id : BigInt? | @db.UnsignedBigInt | line 985
- ai_classifications : ai_classifications[] |  | line 986
- comments : comments[] |  | line 987
- group_content_reports : group_content_reports[] |  | line 988
- group_post_controls : group_post_controls? |  | line 989
- moderation_logs : moderation_logs[] |  | line 990
- post_likes : post_likes[] |  | line 991
- post_media : post_media[] |  | line 992
- post_saves : post_saves[] |  | line 993
- post_shares : post_shares[] |  | line 994
- community_groups : community_groups? | @relation | line 995
- posts : posts? | @relation | line 996
- other_posts : posts[] | @relation | line 997
- users : users | @relation | line 998
- organizations : organizations? | @relation | line 999
- post_categories : post_categories | @relation | line 1000
- administrative_areas : administrative_areas? | @relation | line 1001
- reports : reports[] |  | line 1002
- Model attribute: index | line 1004
- Model attribute: index | line 1005
- Model attribute: index | line 1006
- Model attribute: index | line 1007
- Model attribute: index | line 1008
- Model attribute: index | line 1009
- Model attribute: index | line 1010

### model reports | apps/backend/prisma/schema.prisma:1014
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1015
- reporter_id : BigInt | @db.UnsignedBigInt | line 1016
- post_id : BigInt? | @db.UnsignedBigInt | line 1017
- comment_id : BigInt? | @db.UnsignedBigInt | line 1018
- support_request_id : BigInt? | @db.UnsignedBigInt | line 1019
- resource_id : BigInt? | @db.UnsignedBigInt | line 1020
- campaign_id : BigInt? | @db.UnsignedBigInt | line 1021
- reason : String | @db.Text | line 1022
- status : String | @default, @db.VarChar | line 1023
- created_at : DateTime | @default | line 1024
- moderation_logs : moderation_logs[] |  | line 1025
- users : users | @relation | line 1026
- posts : posts? | @relation | line 1027
- comments : comments? | @relation | line 1028
- support_requests : support_requests? | @relation | line 1029
- donation_resources : donation_resources? | @relation | line 1030
- campaigns : campaigns? | @relation | line 1031
- Model attribute: index | line 1033
- Model attribute: index | line 1034
- Model attribute: index | line 1035
- Model attribute: index | line 1036
- Model attribute: index | line 1037
- Model attribute: index | line 1038

### model resource_categories | apps/backend/prisma/schema.prisma:1041
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1042
- name : String | @unique, @db.VarChar | line 1043
- description : String? | @db.Text | line 1044
- is_active : Boolean | @default | line 1045
- created_at : DateTime | @default | line 1046
- donation_resources : donation_resources[] |  | line 1047
- support_request_items : support_request_items[] |  | line 1048

### model resource_handovers | apps/backend/prisma/schema.prisma:1052
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1053
- resource_request_id : BigInt? | @db.UnsignedBigInt | line 1054
- quantity : Decimal? | @db.Decimal | line 1055
- private_address : String? | @db.VarChar | line 1056
- scheduled_at : DateTime? |  | line 1057
- donor_confirmed_at : DateTime? |  | line 1058
- receiver_confirmed_at : DateTime? |  | line 1059
- status : String | @default, @db.VarChar | line 1060
- created_at : DateTime | @default | line 1061
- updated_at : DateTime | @default | line 1062
- support_pledge_id : BigInt? | @db.UnsignedBigInt | line 1063
- coordinator_id : BigInt? | @db.UnsignedBigInt | line 1064
- actual_started_at : DateTime? |  | line 1065
- actual_ended_at : DateTime? |  | line 1066
- receipt_code : String? | @unique, @db.VarChar | line 1067
- finalized_at : DateTime? |  | line 1068
- conversations : conversations[] |  | line 1069
- handover_appointments : handover_appointments[] |  | line 1070
- handover_confirmations : handover_confirmations[] |  | line 1071
- handover_items : handover_items[] |  | line 1072
- handover_media : handover_media[] |  | line 1073
- users : users? | @relation | line 1074
- support_pledges : support_pledges? | @relation | line 1075
- resource_requests : resource_requests? | @relation | line 1076
- Model attribute: index | line 1078
- Model attribute: index | line 1079
- Model attribute: index | line 1080

### model resource_history | apps/backend/prisma/schema.prisma:1083
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1084
- resource_id : BigInt | @db.UnsignedBigInt | line 1085
- actor_id : BigInt | @db.UnsignedBigInt | line 1086
- action : String | @db.VarChar | line 1087
- quantity_delta : Decimal? | @db.Decimal | line 1088
- details : Json? |  | line 1089
- created_at : DateTime | @default | line 1090
- donation_resources : donation_resources | @relation | line 1091
- users : users | @relation | line 1092
- Model attribute: index | line 1094
- Model attribute: index | line 1095

### model resource_images | apps/backend/prisma/schema.prisma:1098
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1099
- resource_id : BigInt | @db.UnsignedBigInt | line 1100
- media_id : BigInt | @db.UnsignedBigInt | line 1101
- created_at : DateTime | @default | line 1102
- donation_resources : donation_resources | @relation | line 1103
- media_files : media_files | @relation | line 1104
- Model attribute: unique | line 1106
- Model attribute: index | line 1107

### model resource_package_items | apps/backend/prisma/schema.prisma:1111
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1112
- resource_id : BigInt | @db.UnsignedBigInt | line 1113
- sort_order : Int | @db.UnsignedSmallInt | line 1114
- name : String | @db.VarChar | line 1115
- unit : String | @db.VarChar | line 1116
- quantity : Decimal | @db.Decimal | line 1117
- created_at : DateTime | @default | line 1118
- updated_at : DateTime | @default | line 1119
- donation_resources : donation_resources | @relation | line 1120
- resource_request_items : resource_request_items[] |  | line 1121
- Model attribute: unique | line 1123
- Model attribute: unique | line 1124

### model resource_requests | apps/backend/prisma/schema.prisma:1128
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1129
- resource_id : BigInt | @db.UnsignedBigInt | line 1130
- requester_id : BigInt | @db.UnsignedBigInt | line 1131
- quantity : Decimal | @db.Decimal | line 1132
- message : String? | @db.Text | line 1133
- status : String | @default, @db.VarChar | line 1134
- created_at : DateTime | @default | line 1135
- updated_at : DateTime | @default | line 1136
- aid_agreements : aid_agreements? |  | line 1137
- conversations : conversations[] |  | line 1138
- resource_handovers : resource_handovers[] |  | line 1139
- resource_request_items : resource_request_items[] |  | line 1140
- donation_resources : donation_resources | @relation | line 1141
- users : users | @relation | line 1142
- Model attribute: unique | line 1144
- Model attribute: index | line 1145
- Model attribute: index | line 1146

### model role_permissions | apps/backend/prisma/schema.prisma:1149
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1150
- role_id : BigInt | @db.UnsignedBigInt | line 1151
- permission_id : BigInt | @db.UnsignedBigInt | line 1152
- created_at : DateTime | @default | line 1153
- roles : roles | @relation | line 1154
- permissions : permissions | @relation | line 1155
- Model attribute: unique | line 1157
- Model attribute: index | line 1158

### model roles | apps/backend/prisma/schema.prisma:1161
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1162
- code : String | @unique, @db.VarChar | line 1163
- name : String | @db.VarChar | line 1164
- description : String? | @db.VarChar | line 1165
- is_active : Boolean | @default | line 1166
- created_at : DateTime | @default | line 1167
- updated_at : DateTime | @default | line 1168
- role_permissions : role_permissions[] |  | line 1169
- user_roles : user_roles[] |  | line 1170

### model skills | apps/backend/prisma/schema.prisma:1173
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1174
- name : String | @unique, @db.VarChar | line 1175
- description : String? | @db.Text | line 1176
- is_active : Boolean | @default | line 1177
- created_at : DateTime | @default | line 1178
- volunteer_skills : volunteer_skills[] |  | line 1179

### model sponsor_profiles | apps/backend/prisma/schema.prisma:1182
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1183
- user_id : BigInt | @unique, @db.UnsignedBigInt | line 1184
- name : String | @db.VarChar | line 1185
- description : String? | @db.Text | line 1186
- contact_info : String? | @db.VarChar | line 1187
- status : String | @default, @db.VarChar | line 1188
- created_at : DateTime | @default | line 1189
- donation_resources : donation_resources[] |  | line 1190
- users : users | @relation | line 1191

### model support_assignments | apps/backend/prisma/schema.prisma:1195
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1196
- support_request_id : BigInt | @db.UnsignedBigInt | line 1197
- assignee_id : BigInt? | @db.UnsignedBigInt | line 1198
- organization_id : BigInt? | @db.UnsignedBigInt | line 1199
- assigned_by : BigInt | @db.UnsignedBigInt | line 1200
- status : String | @default, @db.VarChar | line 1201
- created_at : DateTime | @default | line 1202
- support_requests : support_requests | @relation | line 1203
- users_support_assignments_assignee_idTousers : users? | @relation | line 1204
- organizations : organizations? | @relation | line 1205
- users_support_assignments_assigned_byTousers : users | @relation | line 1206
- Model attribute: index | line 1208
- Model attribute: index | line 1209
- Model attribute: index | line 1210
- Model attribute: index | line 1211

### model support_categories | apps/backend/prisma/schema.prisma:1214
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1215
- name : String | @unique, @db.VarChar | line 1216
- description : String? | @db.Text | line 1217
- is_active : Boolean | @default | line 1218
- created_at : DateTime | @default | line 1219
- support_requests : support_requests[] |  | line 1220

### model support_confirmations | apps/backend/prisma/schema.prisma:1224
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1225
- support_request_id : BigInt | @db.UnsignedBigInt | line 1226
- confirmed_by : BigInt | @db.UnsignedBigInt | line 1227
- is_received : Boolean |  | line 1228
- feedback : String? | @db.Text | line 1229
- rating : Int? | @db.UnsignedTinyInt | line 1230
- created_at : DateTime | @default | line 1231
- support_requests : support_requests | @relation | line 1232
- users : users | @relation | line 1233
- Model attribute: index | line 1235
- Model attribute: index | line 1236

### model support_pledge_items | apps/backend/prisma/schema.prisma:1240
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1241
- pledge_id : BigInt | @db.UnsignedBigInt | line 1242
- support_request_id : BigInt | @db.UnsignedBigInt | line 1243
- request_item_id : BigInt | @db.UnsignedBigInt | line 1244
- quantity_pledged : Decimal | @db.Decimal | line 1245
- condition_note : String? | @db.VarChar | line 1246
- created_at : DateTime | @default | line 1247
- quantity_completed : Decimal? | @db.Decimal | line 1248
- handover_items : handover_items[] |  | line 1249
- support_pledges : support_pledges | @relation | line 1250
- support_request_items : support_request_items | @relation | line 1251
- Model attribute: unique | line 1253
- Model attribute: index | line 1254
- Model attribute: index | line 1255

### model support_pledges | apps/backend/prisma/schema.prisma:1259
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1260
- support_request_id : BigInt | @db.UnsignedBigInt | line 1261
- pledger_id : BigInt | @db.UnsignedBigInt | line 1262
- organization_id : BigInt? | @db.UnsignedBigInt | line 1263
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 1264
- message : String? | @db.Text | line 1265
- preferred_start_at : DateTime? |  | line 1266
- preferred_end_at : DateTime? |  | line 1267
- preferred_location_id : BigInt? | @db.UnsignedBigInt | line 1268
- commitment_accepted_at : DateTime? |  | line 1269
- commitment_version : String? | @db.VarChar | line 1270
- status : support_pledges_status | @default | line 1271
- review_note : String? | @db.Text | line 1272
- reviewed_at : DateTime? |  | line 1273
- created_at : DateTime | @default | line 1274
- updated_at : DateTime | @default | line 1275
- aid_agreements : aid_agreements? |  | line 1276
- resource_handovers : resource_handovers[] |  | line 1277
- support_pledge_items : support_pledge_items[] |  | line 1278
- support_requests : support_requests | @relation | line 1279
- users_support_pledges_pledger_idTousers : users | @relation | line 1280
- organizations : organizations? | @relation | line 1281
- users_support_pledges_reviewed_byTousers : users? | @relation | line 1282
- locations : locations? | @relation | line 1283
- Model attribute: unique | line 1285
- Model attribute: index | line 1286
- Model attribute: index | line 1287
- Model attribute: index | line 1288
- Model attribute: index | line 1289
- Model attribute: index | line 1290

### model support_request_items | apps/backend/prisma/schema.prisma:1294
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1295
- support_request_id : BigInt | @db.UnsignedBigInt | line 1296
- resource_category_id : BigInt? | @db.UnsignedBigInt | line 1297
- name : String | @db.VarChar | line 1298
- unit : String | @db.VarChar | line 1299
- quantity_needed : Decimal | @db.Decimal | line 1300
- quantity_reserved : Decimal | @default, @db.Decimal | line 1301
- quantity_received : Decimal | @default, @db.Decimal | line 1302
- description : String? | @db.Text | line 1303
- created_at : DateTime | @default | line 1304
- updated_at : DateTime | @default | line 1305
- support_pledge_items : support_pledge_items[] |  | line 1306
- support_requests : support_requests | @relation | line 1307
- resource_categories : resource_categories? | @relation | line 1308
- Model attribute: unique | line 1310
- Model attribute: index | line 1311
- Model attribute: index | line 1312

### model support_request_media | apps/backend/prisma/schema.prisma:1315
- support_request_id : BigInt | @db.UnsignedBigInt | line 1316
- media_id : BigInt | @db.UnsignedBigInt | line 1317
- sort_order : Int | @default, @db.UnsignedSmallInt | line 1318
- created_at : DateTime | @default | line 1319
- support_requests : support_requests | @relation | line 1320
- media_files : media_files | @relation | line 1321
- Model attribute: id | line 1323
- Model attribute: index | line 1324

### model support_requests | apps/backend/prisma/schema.prisma:1327
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1328
- requester_id : BigInt | @db.UnsignedBigInt | line 1329
- category_id : BigInt | @db.UnsignedBigInt | line 1330
- area_id : BigInt? | @db.UnsignedBigInt | line 1331
- title : String | @db.VarChar | line 1332
- description : String | @db.Text | line 1333
- priority : support_requests_priority | @default | line 1334
- private_address : String? | @db.VarChar | line 1335
- private_contact : String? | @db.VarChar | line 1336
- needed_at : DateTime? |  | line 1337
- media_id : BigInt? | @db.UnsignedBigInt | line 1338
- status : String | @default, @db.VarChar | line 1339
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 1340
- created_at : DateTime | @default | line 1341
- updated_at : DateTime | @default | line 1342
- workflow_version : Int | @default, @db.UnsignedTinyInt | line 1343
- ai_classifications : ai_classifications[] |  | line 1344
- aid_social_interactions : aid_social_interactions[] |  | line 1345
- conversations : conversations[] |  | line 1346
- moderation_logs : moderation_logs[] |  | line 1347
- reports : reports[] |  | line 1348
- support_assignments : support_assignments[] |  | line 1349
- support_confirmations : support_confirmations[] |  | line 1350
- support_pledges : support_pledges[] |  | line 1351
- support_request_items : support_request_items[] |  | line 1352
- support_request_media : support_request_media[] |  | line 1353
- users_support_requests_requester_idTousers : users | @relation | line 1354
- support_categories : support_categories | @relation | line 1355
- administrative_areas : administrative_areas? | @relation | line 1356
- media_files : media_files? | @relation | line 1357
- users_support_requests_reviewed_byTousers : users? | @relation | line 1358
- support_updates : support_updates[] |  | line 1359
- volunteer_tasks : volunteer_tasks[] |  | line 1360
- Model attribute: index | line 1362
- Model attribute: index | line 1363
- Model attribute: index | line 1364
- Model attribute: index | line 1365
- Model attribute: index | line 1366

### model support_updates | apps/backend/prisma/schema.prisma:1369
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1370
- support_request_id : BigInt | @db.UnsignedBigInt | line 1371
- author_id : BigInt | @db.UnsignedBigInt | line 1372
- content : String | @db.Text | line 1373
- media_id : BigInt? | @db.UnsignedBigInt | line 1374
- created_at : DateTime | @default | line 1375
- support_requests : support_requests | @relation | line 1376
- users : users | @relation | line 1377
- media_files : media_files? | @relation | line 1378
- Model attribute: index | line 1380
- Model attribute: index | line 1381
- Model attribute: index | line 1382

### model system_settings | apps/backend/prisma/schema.prisma:1385
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1386
- setting_key : String | @unique, @db.VarChar | line 1387
- setting_value : Json |  | line 1388
- updated_by : BigInt? | @db.UnsignedBigInt | line 1389
- created_at : DateTime | @default | line 1390
- updated_at : DateTime | @default | line 1391
- users : users? | @relation | line 1392
- Model attribute: index | line 1394

### model user_blocks | apps/backend/prisma/schema.prisma:1398
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1399
- blocker_id : BigInt | @db.UnsignedBigInt | line 1400
- blocked_id : BigInt | @db.UnsignedBigInt | line 1401
- created_at : DateTime | @default | line 1402
- users_user_blocks_blocker_idTousers : users | @relation | line 1403
- users_user_blocks_blocked_idTousers : users | @relation | line 1404
- Model attribute: unique | line 1406
- Model attribute: index | line 1407

### model user_profiles | apps/backend/prisma/schema.prisma:1410
- user_id : BigInt | @id, @db.UnsignedBigInt | line 1411
- full_name : String | @db.VarChar | line 1412
- display_name : String? | @db.VarChar | line 1413
- bio : String? | @db.Text | line 1414
- avatar_id : BigInt? | @db.UnsignedBigInt | line 1415
- cover_id : BigInt? | @db.UnsignedBigInt | line 1416
- area_id : BigInt? | @db.UnsignedBigInt | line 1417
- profile_visibility : user_profiles_profile_visibility | @default | line 1418
- created_at : DateTime | @default | line 1419
- updated_at : DateTime | @default | line 1420
- user_profile_details : user_profile_details? |  | line 1421
- users : users | @relation | line 1422
- media_files_user_profiles_avatar_idTomedia_files : media_files? | @relation | line 1423
- media_files_user_profiles_cover_idTomedia_files : media_files? | @relation | line 1424
- administrative_areas : administrative_areas? | @relation | line 1425
- Model attribute: index | line 1427
- Model attribute: index | line 1428
- Model attribute: index | line 1429

### model user_roles | apps/backend/prisma/schema.prisma:1432
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1433
- user_id : BigInt | @db.UnsignedBigInt | line 1434
- role_id : BigInt | @db.UnsignedBigInt | line 1435
- assigned_by : BigInt? | @db.UnsignedBigInt | line 1436
- created_at : DateTime | @default | line 1437
- users_user_roles_user_idTousers : users | @relation | line 1438
- roles : roles | @relation | line 1439
- users_user_roles_assigned_byTousers : users? | @relation | line 1440
- Model attribute: unique | line 1442
- Model attribute: index | line 1443
- Model attribute: index | line 1444

### model user_sessions | apps/backend/prisma/schema.prisma:1447
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1448
- user_id : BigInt | @db.UnsignedBigInt | line 1449
- refresh_token_hash : String | @unique, @db.Char | line 1450
- device_name : String? | @db.VarChar | line 1451
- platform : user_sessions_platform |  | line 1452
- ip_address : String? | @db.VarChar | line 1453
- user_agent : String? | @db.Text | line 1454
- expires_at : DateTime |  | line 1455
- revoked_at : DateTime? |  | line 1456
- last_used_at : DateTime? |  | line 1457
- created_at : DateTime | @default | line 1458
- mfa_verified_at : DateTime? |  | line 1459
- session_refresh_tokens : session_refresh_tokens[] |  | line 1460
- users : users | @relation | line 1461
- Model attribute: index | line 1463
- Model attribute: index | line 1464

### model user_verifications | apps/backend/prisma/schema.prisma:1467
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1468
- user_id : BigInt | @db.UnsignedBigInt | line 1469
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 1470
- status : String | @default, @db.VarChar | line 1471
- review_note : String? | @db.Text | line 1472
- reviewed_at : DateTime? |  | line 1473
- expires_at : DateTime? |  | line 1474
- created_at : DateTime | @default | line 1475
- verification_type : String | @db.VarChar | line 1476
- updated_at : DateTime | @default | line 1477
- users_user_verifications_user_idTousers : users | @relation | line 1478
- users_user_verifications_reviewed_byTousers : users? | @relation | line 1479
- verification_documents : verification_documents[] |  | line 1480
- Model attribute: index | line 1482
- Model attribute: index | line 1483

### model users | apps/backend/prisma/schema.prisma:1487
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1488
- email : String? | @unique, @db.VarChar | line 1489
- phone : String? | @unique, @db.VarChar | line 1490
- password_hash : String | @db.VarChar | line 1491
- status : users_status | @default | line 1492
- email_verified_at : DateTime? |  | line 1493
- phone_verified_at : DateTime? |  | line 1494
- last_login_at : DateTime? |  | line 1495
- deleted_at : DateTime? |  | line 1496
- created_at : DateTime | @default | line 1497
- updated_at : DateTime | @default | line 1498
- ai_conversations : ai_conversations[] |  | line 1499
- ai_suggestions : ai_suggestions[] |  | line 1500
- aid_social_interactions : aid_social_interactions[] |  | line 1501
- appeal_reviews : appeal_reviews[] |  | line 1502
- appeals : appeals[] |  | line 1503
- area_coordinators_area_coordinators_user_idTousers : area_coordinators[] | @relation | line 1504
- area_coordinators_area_coordinators_assigned_byTousers : area_coordinators[] | @relation | line 1505
- audit_logs : audit_logs[] |  | line 1506
- auth_tokens : auth_tokens[] |  | line 1507
- campaign_demo_donations : campaign_demo_donations[] |  | line 1508
- campaign_demo_expenses : campaign_demo_expenses[] |  | line 1509
- campaign_demo_referrals : campaign_demo_referrals[] |  | line 1510
- campaign_demo_volunteers : campaign_demo_volunteers[] |  | line 1511
- campaign_members : campaign_members[] |  | line 1512
- campaign_reports : campaign_reports[] |  | line 1513
- campaign_updates : campaign_updates[] |  | line 1514
- campaign_verifications : campaign_verifications[] |  | line 1515
- comments : comments[] |  | line 1516
- community_groups : community_groups[] |  | line 1517
- conversation_members : conversation_members[] |  | line 1518
- conversations : conversations[] |  | line 1519
- direct_conversation_pairs : direct_conversation_pairs[] |  | line 1520
- donation_resources : donation_resources[] |  | line 1521
- follows_follows_follower_idTousers : follows[] | @relation | line 1522
- follows_follows_followed_idTousers : follows[] | @relation | line 1523
- friendships_friendships_user_high_idTousers : friendships[] | @relation | line 1524
- friendships_friendships_user_low_idTousers : friendships[] | @relation | line 1525
- friendships_friendships_requested_byTousers : friendships[] | @relation | line 1526
- group_content_reports_group_content_reports_reporter_idTousers : group_content_reports[] | @relation | line 1527
- group_content_reports_group_content_reports_resolved_byTousers : group_content_reports[] | @relation | line 1528
- group_invitations_group_invitations_invitee_idTousers : group_invitations[] | @relation | line 1529
- group_invitations_group_invitations_inviter_idTousers : group_invitations[] | @relation | line 1530
- group_member_restrictions_group_member_restrictions_imposed_byTousers : group_member_restrictions[] | @relation | line 1531
- group_member_restrictions_group_member_restrictions_revoked_byTousers : group_member_restrictions[] | @relation | line 1532
- group_members_group_members_reviewed_byTousers : group_members[] | @relation | line 1533
- group_members_group_members_user_idTousers : group_members[] | @relation | line 1534
- group_moderation_logs : group_moderation_logs[] |  | line 1535
- group_post_controls : group_post_controls[] |  | line 1536
- group_role_permissions : group_role_permissions[] |  | line 1537
- group_settings : group_settings[] |  | line 1538
- handover_appointments : handover_appointments[] |  | line 1539
- handover_confirmations : handover_confirmations[] |  | line 1540
- incident_confirmations : incident_confirmations[] |  | line 1541
- incident_updates : incident_updates[] |  | line 1542
- incidents_incidents_reporter_idTousers : incidents[] | @relation | line 1543
- incidents_incidents_reviewed_byTousers : incidents[] | @relation | line 1544
- location_reports : location_reports[] |  | line 1545
- location_suggestions_location_suggestions_submitted_byTousers : location_suggestions[] | @relation | line 1546
- location_suggestions_location_suggestions_reviewed_byTousers : location_suggestions[] | @relation | line 1547
- location_verifications : location_verifications[] |  | line 1548
- locations : locations[] |  | line 1549
- media_files : media_files[] |  | line 1550
- message_reports : message_reports[] |  | line 1551
- moderation_logs : moderation_logs[] |  | line 1552
- notification_settings : notification_settings? |  | line 1553
- notifications : notifications[] |  | line 1554
- organization_followers : organization_followers[] |  | line 1555
- organization_members : organization_members[] |  | line 1556
- organization_verifications : organization_verifications[] |  | line 1557
- organizations : organizations[] |  | line 1558
- post_likes : post_likes[] |  | line 1559
- post_saves : post_saves[] |  | line 1560
- post_shares : post_shares[] |  | line 1561
- posts : posts[] |  | line 1562
- reports : reports[] |  | line 1563
- resource_handovers : resource_handovers[] |  | line 1564
- resource_history : resource_history[] |  | line 1565
- resource_requests : resource_requests[] |  | line 1566
- sponsor_profiles : sponsor_profiles? |  | line 1567
- support_assignments_support_assignments_assignee_idTousers : support_assignments[] | @relation | line 1568
- support_assignments_support_assignments_assigned_byTousers : support_assignments[] | @relation | line 1569
- support_confirmations : support_confirmations[] |  | line 1570
- support_pledges_support_pledges_pledger_idTousers : support_pledges[] | @relation | line 1571
- support_pledges_support_pledges_reviewed_byTousers : support_pledges[] | @relation | line 1572
- support_requests_support_requests_requester_idTousers : support_requests[] | @relation | line 1573
- support_requests_support_requests_reviewed_byTousers : support_requests[] | @relation | line 1574
- support_updates : support_updates[] |  | line 1575
- system_settings : system_settings[] |  | line 1576
- user_blocks_user_blocks_blocker_idTousers : user_blocks[] | @relation | line 1577
- user_blocks_user_blocks_blocked_idTousers : user_blocks[] | @relation | line 1578
- user_messaging_settings : user_messaging_settings? |  | line 1579
- user_mfa_challenges : user_mfa_challenges[] |  | line 1580
- user_mfa_methods : user_mfa_methods? |  | line 1581
- user_profiles : user_profiles? |  | line 1582
- user_roles_user_roles_user_idTousers : user_roles[] | @relation | line 1583
- user_roles_user_roles_assigned_byTousers : user_roles[] | @relation | line 1584
- user_sessions : user_sessions[] |  | line 1585
- user_verifications_user_verifications_user_idTousers : user_verifications[] | @relation | line 1586
- user_verifications_user_verifications_reviewed_byTousers : user_verifications[] | @relation | line 1587
- volunteer_profiles : volunteer_profiles? |  | line 1588
- volunteer_registrations : volunteer_registrations[] |  | line 1589
- volunteer_task_updates : volunteer_task_updates[] |  | line 1590
- volunteer_tasks : volunteer_tasks[] |  | line 1591

### model verification_documents | apps/backend/prisma/schema.prisma:1595
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1596
- verification_id : BigInt? | @db.UnsignedBigInt | line 1597
- organization_verification_id : BigInt? | @db.UnsignedBigInt | line 1598
- campaign_verification_id : BigInt? | @db.UnsignedBigInt | line 1599
- media_id : BigInt | @db.UnsignedBigInt | line 1600
- document_type : String | @db.VarChar | line 1601
- created_at : DateTime | @default | line 1602
- user_verifications : user_verifications? | @relation | line 1603
- organization_verifications : organization_verifications? | @relation | line 1604
- campaign_verifications : campaign_verifications? | @relation | line 1605
- media_files : media_files | @relation | line 1606
- Model attribute: index | line 1608
- Model attribute: index | line 1609
- Model attribute: index | line 1610
- Model attribute: index | line 1611

### model volunteer_profiles | apps/backend/prisma/schema.prisma:1614
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1615
- user_id : BigInt | @unique, @db.UnsignedBigInt | line 1616
- area_id : BigInt? | @db.UnsignedBigInt | line 1617
- availability : String? | @db.Text | line 1618
- interests : String? | @db.Text | line 1619
- status : String | @default, @db.VarChar | line 1620
- created_at : DateTime | @default | line 1621
- updated_at : DateTime | @default | line 1622
- users : users | @relation | line 1623
- administrative_areas : administrative_areas? | @relation | line 1624
- volunteer_registrations : volunteer_registrations[] |  | line 1625
- volunteer_skills : volunteer_skills[] |  | line 1626
- Model attribute: index | line 1628

### model volunteer_registrations | apps/backend/prisma/schema.prisma:1631
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1632
- task_id : BigInt | @db.UnsignedBigInt | line 1633
- volunteer_id : BigInt | @db.UnsignedBigInt | line 1634
- status : String | @default, @db.VarChar | line 1635
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 1636
- created_at : DateTime | @default | line 1637
- volunteer_tasks : volunteer_tasks | @relation | line 1638
- volunteer_profiles : volunteer_profiles | @relation | line 1639
- users : users? | @relation | line 1640
- volunteer_task_updates : volunteer_task_updates[] |  | line 1641
- Model attribute: unique | line 1643
- Model attribute: index | line 1644
- Model attribute: index | line 1645

### model volunteer_skills | apps/backend/prisma/schema.prisma:1648
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1649
- volunteer_id : BigInt | @db.UnsignedBigInt | line 1650
- skill_id : BigInt | @db.UnsignedBigInt | line 1651
- created_at : DateTime | @default | line 1652
- volunteer_profiles : volunteer_profiles | @relation | line 1653
- skills : skills | @relation | line 1654
- Model attribute: unique | line 1656
- Model attribute: index | line 1657

### model volunteer_task_updates | apps/backend/prisma/schema.prisma:1660
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1661
- registration_id : BigInt | @db.UnsignedBigInt | line 1662
- author_id : BigInt | @db.UnsignedBigInt | line 1663
- content : String | @db.Text | line 1664
- media_id : BigInt? | @db.UnsignedBigInt | line 1665
- created_at : DateTime | @default | line 1666
- volunteer_registrations : volunteer_registrations | @relation | line 1667
- users : users | @relation | line 1668
- media_files : media_files? | @relation | line 1669
- Model attribute: index | line 1671
- Model attribute: index | line 1672
- Model attribute: index | line 1673

### model volunteer_tasks | apps/backend/prisma/schema.prisma:1677
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1678
- campaign_id : BigInt? | @db.UnsignedBigInt | line 1679
- support_request_id : BigInt? | @db.UnsignedBigInt | line 1680
- organization_id : BigInt? | @db.UnsignedBigInt | line 1681
- created_by : BigInt | @db.UnsignedBigInt | line 1682
- title : String | @db.VarChar | line 1683
- description : String? | @db.Text | line 1684
- capacity : Int | @default, @db.UnsignedInt | line 1685
- starts_at : DateTime? |  | line 1686
- ends_at : DateTime? |  | line 1687
- status : String | @default, @db.VarChar | line 1688
- created_at : DateTime | @default | line 1689
- updated_at : DateTime | @default | line 1690
- volunteer_registrations : volunteer_registrations[] |  | line 1691
- campaigns : campaigns? | @relation | line 1692
- support_requests : support_requests? | @relation | line 1693
- organizations : organizations? | @relation | line 1694
- users : users | @relation | line 1695
- Model attribute: index | line 1697
- Model attribute: index | line 1698
- Model attribute: index | line 1699
- Model attribute: index | line 1700

### model session_refresh_tokens | apps/backend/prisma/schema.prisma:1703
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1704
- session_id : BigInt | @db.UnsignedBigInt | line 1705
- token_hash : String | @unique, @db.Char | line 1706
- expires_at : DateTime |  | line 1707
- used_at : DateTime? |  | line 1708
- revoked_at : DateTime? |  | line 1709
- replaced_by_id : BigInt? | @unique, @db.UnsignedBigInt | line 1710
- created_at : DateTime | @default | line 1711
- session_refresh_tokens : session_refresh_tokens? | @relation | line 1712
- other_session_refresh_tokens : session_refresh_tokens? | @relation | line 1713
- user_sessions : user_sessions | @relation | line 1714
- Model attribute: unique | line 1716
- Model attribute: unique | line 1717
- Model attribute: index | line 1718
- Model attribute: index | line 1719

### model user_mfa_challenges | apps/backend/prisma/schema.prisma:1723
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1724
- user_id : BigInt | @db.UnsignedBigInt | line 1725
- method_id : BigInt? | @db.UnsignedBigInt | line 1726
- method_generation : BigInt? | @db.UnsignedBigInt | line 1727
- kind : user_mfa_challenges_kind |  | line 1728
- token_hash : Bytes | @unique, @db.Binary | line 1729
- credential_binding : Bytes? | @db.Binary | line 1730
- binding_key_id : String? | @db.VarChar | line 1731
- platform : user_mfa_challenges_platform? |  | line 1732
- device_name : String? | @db.VarChar | line 1733
- expires_at : DateTime |  | line 1734
- consumed_at : DateTime? |  | line 1735
- revoked_at : DateTime? |  | line 1736
- failed_attempts : Int | @default, @db.UnsignedSmallInt | line 1737
- created_at : DateTime | @default | line 1738
- user_mfa_methods : user_mfa_methods? | @relation | line 1739
- users : users | @relation | line 1740
- Model attribute: index | line 1742
- Model attribute: index | line 1743
- Model attribute: index | line 1744

### model user_mfa_methods | apps/backend/prisma/schema.prisma:1748
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1749
- user_id : BigInt | @unique, @db.UnsignedBigInt | line 1750
- generation : BigInt | @default, @db.UnsignedBigInt | line 1751
- status : user_mfa_methods_status | @default | line 1752
- secret_ciphertext : Bytes? | @db.VarBinary | line 1753
- secret_nonce : Bytes? | @db.Binary | line 1754
- secret_tag : Bytes? | @db.Binary | line 1755
- key_id : String? | @db.VarChar | line 1756
- enrollment_expires_at : DateTime? |  | line 1757
- confirmed_at : DateTime? |  | line 1758
- revoked_at : DateTime? |  | line 1759
- last_used_step : BigInt? | @db.UnsignedBigInt | line 1760
- failure_window_started_at : DateTime? |  | line 1761
- failed_attempts : Int | @default, @db.UnsignedSmallInt | line 1762
- locked_until : DateTime? |  | line 1763
- created_at : DateTime | @default | line 1764
- updated_at : DateTime | @default | line 1765
- user_mfa_challenges : user_mfa_challenges[] |  | line 1766
- users : users | @relation | line 1767
- user_mfa_recovery_codes : user_mfa_recovery_codes[] |  | line 1768
- Model attribute: unique | line 1770

### model user_mfa_recovery_codes | apps/backend/prisma/schema.prisma:1774
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1775
- method_id : BigInt | @db.UnsignedBigInt | line 1776
- method_generation : BigInt | @db.UnsignedBigInt | line 1777
- code_hash : Bytes | @unique, @db.Binary | line 1778
- used_at : DateTime? |  | line 1779
- revoked_at : DateTime? |  | line 1780
- created_at : DateTime | @default | line 1781
- user_mfa_methods : user_mfa_methods | @relation | line 1782
- Model attribute: index | line 1784

### model community_groups | apps/backend/prisma/schema.prisma:1788
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1789
- owner_id : BigInt | @db.UnsignedBigInt | line 1790
- category_id : BigInt | @db.UnsignedBigInt | line 1791
- area_id : BigInt? | @db.UnsignedBigInt | line 1792
- name : String | @db.VarChar | line 1793
- description : String? | @db.Text | line 1794
- avatar_id : BigInt? | @db.UnsignedBigInt | line 1795
- cover_id : BigInt? | @db.UnsignedBigInt | line 1796
- visibility : community_groups_visibility | @default | line 1797
- join_policy : community_groups_join_policy | @default | line 1798
- post_policy : community_groups_post_policy | @default | line 1799
- status : community_groups_status | @default | line 1800
- deleted_at : DateTime? | @db.DateTime | line 1801
- created_at : DateTime | @default, @db.DateTime | line 1802
- updated_at : DateTime | @default, @db.DateTime | line 1803
- administrative_areas : administrative_areas? | @relation | line 1804
- media_files_community_groups_avatar_idTomedia_files : media_files? | @relation | line 1805
- group_categories : group_categories | @relation | line 1806
- media_files_community_groups_cover_idTomedia_files : media_files? | @relation | line 1807
- users : users | @relation | line 1808
- group_content_reports : group_content_reports[] |  | line 1809
- group_invitations : group_invitations[] |  | line 1810
- group_members : group_members[] |  | line 1811
- group_moderation_logs : group_moderation_logs[] |  | line 1812
- group_post_controls : group_post_controls[] |  | line 1813
- group_role_permissions : group_role_permissions[] |  | line 1814
- group_rules : group_rules[] |  | line 1815
- group_settings : group_settings? |  | line 1816
- posts : posts[] |  | line 1817
- Model attribute: index | line 1819
- Model attribute: index | line 1820
- Model attribute: index | line 1821
- Model attribute: index | line 1822
- Model attribute: index | line 1823
- Model attribute: index | line 1824

### model group_categories | apps/backend/prisma/schema.prisma:1827
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1828
- name : String | @unique, @db.VarChar | line 1829
- description : String? | @db.Text | line 1830
- is_active : Boolean | @default | line 1831
- created_at : DateTime | @default, @db.DateTime | line 1832
- community_groups : community_groups[] |  | line 1833

### model group_invitations | apps/backend/prisma/schema.prisma:1837
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1838
- group_id : BigInt | @db.UnsignedBigInt | line 1839
- inviter_id : BigInt | @db.UnsignedBigInt | line 1840
- invitee_id : BigInt | @db.UnsignedBigInt | line 1841
- status : group_invitations_status | @default | line 1842
- expires_at : DateTime | @db.DateTime | line 1843
- responded_at : DateTime? | @db.DateTime | line 1844
- created_at : DateTime | @default, @db.DateTime | line 1845
- updated_at : DateTime | @default, @db.DateTime | line 1846
- community_groups : community_groups | @relation | line 1847
- users_group_invitations_invitee_idTousers : users | @relation | line 1848
- users_group_invitations_inviter_idTousers : users | @relation | line 1849
- Model attribute: unique | line 1851
- Model attribute: index | line 1852
- Model attribute: index | line 1853
- Model attribute: index | line 1854

### model group_members | apps/backend/prisma/schema.prisma:1858
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1859
- group_id : BigInt | @db.UnsignedBigInt | line 1860
- user_id : BigInt | @db.UnsignedBigInt | line 1861
- role : group_members_role | @default | line 1862
- status : group_members_status | @default | line 1863
- requested_at : DateTime | @default, @db.DateTime | line 1864
- joined_at : DateTime? | @db.DateTime | line 1865
- reviewed_by : BigInt? | @db.UnsignedBigInt | line 1866
- reviewed_at : DateTime? | @db.DateTime | line 1867
- updated_at : DateTime | @default, @db.DateTime | line 1868
- group_member_restrictions : group_member_restrictions[] |  | line 1869
- community_groups : community_groups | @relation | line 1870
- users_group_members_reviewed_byTousers : users? | @relation | line 1871
- users_group_members_user_idTousers : users | @relation | line 1872
- group_notification_preferences : group_notification_preferences? |  | line 1873
- Model attribute: unique | line 1875
- Model attribute: index | line 1876
- Model attribute: index | line 1877
- Model attribute: index | line 1878
- Model attribute: index | line 1879

### model group_moderation_logs | apps/backend/prisma/schema.prisma:1882
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1883
- group_id : BigInt | @db.UnsignedBigInt | line 1884
- actor_id : BigInt | @db.UnsignedBigInt | line 1885
- target_type : group_moderation_logs_target_type |  | line 1886
- target_id : BigInt | @db.UnsignedBigInt | line 1887
- action : String | @db.VarChar | line 1888
- reason : String? | @db.Text | line 1889
- details : Json? |  | line 1890
- created_at : DateTime | @default, @db.DateTime | line 1891
- users : users | @relation | line 1892
- community_groups : community_groups | @relation | line 1893
- Model attribute: index | line 1895
- Model attribute: index | line 1896
- Model attribute: index | line 1897

### model group_rules | apps/backend/prisma/schema.prisma:1900
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1901
- group_id : BigInt | @db.UnsignedBigInt | line 1902
- title : String | @db.VarChar | line 1903
- content : String | @db.Text | line 1904
- sort_order : Int | @default, @db.UnsignedInt | line 1905
- created_at : DateTime | @default, @db.DateTime | line 1906
- updated_at : DateTime | @default, @db.DateTime | line 1907
- community_groups : community_groups | @relation | line 1908
- Model attribute: index | line 1910

### model user_profile_details | apps/backend/prisma/schema.prisma:1913
- user_id : BigInt | @id, @db.UnsignedBigInt | line 1914
- birth_date : DateTime? | @db.Date | line 1915
- birth_date_visibility : user_profile_details_nickname_visibility | @default | line 1916
- nickname : String? | @db.VarChar | line 1917
- nickname_visibility : user_profile_details_nickname_visibility | @default | line 1918
- gender : String? | @db.VarChar | line 1919
- gender_visibility : user_profile_details_gender_visibility | @default | line 1920
- occupation : String? | @db.VarChar | line 1921
- occupation_visibility : user_profile_details_occupation_visibility | @default | line 1922
- workplace : String? | @db.VarChar | line 1923
- workplace_visibility : user_profile_details_workplace_visibility | @default | line 1924
- job_title : String? | @db.VarChar | line 1925
- job_title_visibility : user_profile_details_job_title_visibility | @default | line 1926
- university : String? | @db.VarChar | line 1927
- university_visibility : user_profile_details_university_visibility | @default | line 1928
- major : String? | @db.VarChar | line 1929
- major_visibility : user_profile_details_major_visibility | @default | line 1930
- high_school : String? | @db.VarChar | line 1931
- high_school_visibility : user_profile_details_high_school_visibility | @default | line 1932
- current_city : String? | @db.VarChar | line 1933
- current_city_visibility : user_profile_details_current_city_visibility | @default | line 1934
- hometown : String? | @db.VarChar | line 1935
- hometown_visibility : user_profile_details_hometown_visibility | @default | line 1936
- languages : Json? |  | line 1937
- languages_visibility : user_profile_details_languages_visibility | @default | line 1938
- interests : Json? |  | line 1939
- interests_visibility : user_profile_details_interests_visibility | @default | line 1940
- community_interests : Json? |  | line 1941
- community_interests_visibility : user_profile_details_community_interests_visibility | @default | line 1942
- website_url : String? | @db.VarChar | line 1943
- website_url_visibility : user_profile_details_website_url_visibility | @default | line 1944
- github_url : String? | @db.VarChar | line 1945
- github_url_visibility : user_profile_details_github_url_visibility | @default | line 1946
- facebook_url : String? | @db.VarChar | line 1947
- facebook_url_visibility : user_profile_details_facebook_url_visibility | @default | line 1948
- linkedin_url : String? | @db.VarChar | line 1949
- linkedin_url_visibility : user_profile_details_linkedin_url_visibility | @default | line 1950
- created_at : DateTime | @default | line 1951
- updated_at : DateTime | @default | line 1952
- contact_phone : String? | @db.VarChar | line 1953
- user_profiles : user_profiles | @relation | line 1954

### model group_content_reports | apps/backend/prisma/schema.prisma:1958
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1959
- group_id : BigInt | @db.UnsignedBigInt | line 1960
- reporter_id : BigInt? | @db.UnsignedBigInt | line 1961
- target_type : group_content_reports_target_type |  | line 1962
- target_id : BigInt | @db.UnsignedBigInt | line 1963
- post_id : BigInt? | @db.UnsignedBigInt | line 1964
- comment_id : BigInt? | @db.UnsignedBigInt | line 1965
- reason : String | @db.VarChar | line 1966
- status : group_content_reports_status | @default | line 1967
- resolved_by : BigInt? | @db.UnsignedBigInt | line 1968
- resolved_at : DateTime? | @db.DateTime | line 1969
- resolution_note : String? | @db.VarChar | line 1970
- created_at : DateTime | @default, @db.DateTime | line 1971
- updated_at : DateTime | @default, @db.DateTime | line 1972
- comments : comments? | @relation | line 1973
- community_groups : community_groups | @relation | line 1974
- posts : posts? | @relation | line 1975
- users_group_content_reports_reporter_idTousers : users? | @relation | line 1976
- users_group_content_reports_resolved_byTousers : users? | @relation | line 1977
- Model attribute: index | line 1979
- Model attribute: index | line 1980
- Model attribute: index | line 1981
- Model attribute: index | line 1982
- Model attribute: index | line 1983
- Model attribute: index | line 1984

### model group_member_restrictions | apps/backend/prisma/schema.prisma:1988
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 1989
- group_id : BigInt | @db.UnsignedBigInt | line 1990
- user_id : BigInt | @db.UnsignedBigInt | line 1991
- restriction_type : group_member_restrictions_restriction_type |  | line 1992
- reason : String | @db.VarChar | line 1993
- imposed_by : BigInt | @db.UnsignedBigInt | line 1994
- starts_at : DateTime | @default, @db.DateTime | line 1995
- expires_at : DateTime | @db.DateTime | line 1996
- revoked_by : BigInt? | @db.UnsignedBigInt | line 1997
- revoked_at : DateTime? | @db.DateTime | line 1998
- revoke_reason : String? | @db.VarChar | line 1999
- created_at : DateTime | @default, @db.DateTime | line 2000
- updated_at : DateTime | @default, @db.DateTime | line 2001
- users_group_member_restrictions_imposed_byTousers : users | @relation | line 2002
- group_members : group_members | @relation | line 2003
- users_group_member_restrictions_revoked_byTousers : users? | @relation | line 2004
- Model attribute: index | line 2006
- Model attribute: index | line 2007
- Model attribute: index | line 2008
- Model attribute: index | line 2009

### model group_notification_preferences | apps/backend/prisma/schema.prisma:2012
- group_id : BigInt | @db.UnsignedBigInt | line 2013
- user_id : BigInt | @db.UnsignedBigInt | line 2014
- notification_level : group_notification_preferences_notification_level | @default | line 2015
- created_at : DateTime | @default, @db.DateTime | line 2016
- updated_at : DateTime | @default, @db.DateTime | line 2017
- group_members : group_members | @relation | line 2018
- Model attribute: id | line 2020

### model group_post_controls | apps/backend/prisma/schema.prisma:2023
- post_id : BigInt | @id, @db.UnsignedBigInt | line 2024
- group_id : BigInt | @db.UnsignedBigInt | line 2025
- pinned_at : DateTime? | @db.DateTime | line 2026
- featured_at : DateTime? | @db.DateTime | line 2027
- comments_locked : Boolean | @default | line 2028
- updated_by : BigInt? | @db.UnsignedBigInt | line 2029
- created_at : DateTime | @default, @db.DateTime | line 2030
- updated_at : DateTime | @default, @db.DateTime | line 2031
- users : users? | @relation | line 2032
- community_groups : community_groups | @relation | line 2033
- posts : posts | @relation | line 2034
- Model attribute: index | line 2036
- Model attribute: index | line 2037
- Model attribute: index | line 2038

### model group_role_permissions | apps/backend/prisma/schema.prisma:2041
- group_id : BigInt | @db.UnsignedBigInt | line 2042
- role : group_role_permissions_role |  | line 2043
- permission_code : group_role_permissions_permission_code |  | line 2044
- decision : group_role_permissions_decision | @default | line 2045
- updated_by : BigInt? | @db.UnsignedBigInt | line 2046
- created_at : DateTime | @default, @db.DateTime | line 2047
- updated_at : DateTime | @default, @db.DateTime | line 2048
- users : users? | @relation | line 2049
- community_groups : community_groups | @relation | line 2050
- Model attribute: id | line 2052
- Model attribute: index | line 2053

### model group_settings | apps/backend/prisma/schema.prisma:2056
- group_id : BigInt | @id, @db.UnsignedBigInt | line 2057
- post_audience : group_settings_post_audience | @default | line 2058
- comment_audience : group_settings_comment_audience | @default | line 2059
- invite_audience : group_settings_invite_audience | @default | line 2060
- allow_content_reports : Boolean | @default | line 2061
- updated_by : BigInt? | @db.UnsignedBigInt | line 2062
- created_at : DateTime | @default, @db.DateTime | line 2063
- updated_at : DateTime | @default, @db.DateTime | line 2064
- users : users? | @relation | line 2065
- community_groups : community_groups | @relation | line 2066
- Model attribute: index | line 2068

### model conversation_member_preferences | apps/backend/prisma/schema.prisma:2071
- conversation_id : BigInt | @db.UnsignedBigInt | line 2072
- user_id : BigInt | @db.UnsignedBigInt | line 2073
- archived_at : DateTime? |  | line 2074
- pinned_at : DateTime? |  | line 2075
- version : BigInt | @default, @db.UnsignedBigInt | line 2076
- updated_at : DateTime | @default | line 2077
- conversation_members : conversation_members | @relation | line 2078
- messenger_conversations : messenger_conversations | @relation | line 2079
- Model attribute: id | line 2081
- Model attribute: index | line 2082

### model direct_conversation_pairs | apps/backend/prisma/schema.prisma:2086
- user_low_id : BigInt | @db.UnsignedBigInt | line 2087
- user_high_id : BigInt | @db.UnsignedBigInt | line 2088
- conversation_id : BigInt | @unique, @db.UnsignedBigInt | line 2089
- requested_by : BigInt | @db.UnsignedBigInt | line 2090
- request_status : direct_conversation_pairs_request_status |  | line 2091
- requested_at : DateTime | @default | line 2092
- responded_at : DateTime? |  | line 2093
- version : BigInt | @default, @db.UnsignedBigInt | line 2094
- updated_at : DateTime | @default | line 2095
- request_consent : Boolean | @default | line 2096
- aid_agreements : aid_agreements[] |  | line 2097
- conversation_members_direct_conversation_pairs_conversation_id_user_high_idToconversation_members : conversation_members | @relation | line 2098
- conversation_members_direct_conversation_pairs_conversation_id_user_low_idToconversation_members : conversation_members | @relation | line 2099
- users : users | @relation | line 2100
- messenger_conversations : messenger_conversations | @relation | line 2101
- Model attribute: id | line 2103
- Model attribute: unique | line 2104
- Model attribute: unique | line 2105
- Model attribute: index | line 2106
- Model attribute: index | line 2107

### model friendships | apps/backend/prisma/schema.prisma:2111
- user_low_id : BigInt | @db.UnsignedBigInt | line 2112
- user_high_id : BigInt | @db.UnsignedBigInt | line 2113
- requested_by : BigInt | @db.UnsignedBigInt | line 2114
- status : friendships_status | @default | line 2115
- requested_at : DateTime | @default | line 2116
- responded_at : DateTime? |  | line 2117
- version : BigInt | @default, @db.UnsignedBigInt | line 2118
- created_at : DateTime | @default | line 2119
- updated_at : DateTime | @default | line 2120
- users_friendships_user_high_idTousers : users | @relation | line 2121
- users_friendships_user_low_idTousers : users | @relation | line 2122
- users_friendships_requested_byTousers : users | @relation | line 2123
- Model attribute: id | line 2125
- Model attribute: index | line 2126
- Model attribute: index | line 2127
- Model attribute: index | line 2128

### model message_reactions | apps/backend/prisma/schema.prisma:2131
- message_id : BigInt | @db.UnsignedBigInt | line 2132
- conversation_id : BigInt | @db.UnsignedBigInt | line 2133
- user_id : BigInt | @db.UnsignedBigInt | line 2134
- reaction : message_reactions_reaction |  | line 2135
- created_at : DateTime | @default | line 2136
- updated_at : DateTime | @default | line 2137
- conversation_members : conversation_members | @relation | line 2138
- messages : messages | @relation | line 2139
- messenger_conversations : messenger_conversations | @relation | line 2140
- Model attribute: id | line 2142
- Model attribute: index | line 2143
- Model attribute: index | line 2144
- Model attribute: index | line 2145

### model message_user_visibility | apps/backend/prisma/schema.prisma:2148
- message_id : BigInt | @db.UnsignedBigInt | line 2149
- conversation_id : BigInt | @db.UnsignedBigInt | line 2150
- user_id : BigInt | @db.UnsignedBigInt | line 2151
- hidden_at : DateTime | @default | line 2152
- conversation_members : conversation_members | @relation | line 2153
- messages : messages | @relation | line 2154
- messenger_conversations : messenger_conversations | @relation | line 2155
- Model attribute: id | line 2157
- Model attribute: index | line 2158
- Model attribute: index | line 2159

### model messenger_conversations | apps/backend/prisma/schema.prisma:2162
- conversation_id : BigInt | @id, @db.UnsignedBigInt | line 2163
- created_at : DateTime | @default | line 2164
- conversation_member_preferences : conversation_member_preferences[] |  | line 2165
- direct_conversation_pairs : direct_conversation_pairs? |  | line 2166
- message_reactions : message_reactions[] |  | line 2167
- message_user_visibility : message_user_visibility[] |  | line 2168
- conversations : conversations | @relation | line 2169

### model user_messaging_settings | apps/backend/prisma/schema.prisma:2172
- user_id : BigInt | @id, @db.UnsignedBigInt | line 2173
- message_request_policy : user_messaging_settings_message_request_policy | @default | line 2174
- active_status_visible : Boolean | @default | line 2175
- version : BigInt | @default, @db.UnsignedBigInt | line 2176
- created_at : DateTime | @default | line 2177
- updated_at : DateTime | @default | line 2178
- users : users | @relation | line 2179

### model aid_agreements | apps/backend/prisma/schema.prisma:2183
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 2184
- support_pledge_id : BigInt? | @unique, @db.UnsignedBigInt | line 2185
- resource_request_id : BigInt? | @unique, @db.UnsignedBigInt | line 2186
- conversation_id : BigInt | @db.UnsignedBigInt | line 2187
- owner_id : BigInt | @db.UnsignedBigInt | line 2188
- applicant_id : BigInt | @db.UnsignedBigInt | line 2189
- terms_snapshot : Json |  | line 2190
- terms_hash : String | @db.Char | line 2191
- owner_confirmed_at : DateTime? |  | line 2192
- applicant_confirmed_at : DateTime? |  | line 2193
- agreed_at : DateTime? |  | line 2194
- status : aid_agreements_status | @default | line 2195
- version : Int | @default, @db.UnsignedInt | line 2196
- created_at : DateTime | @default | line 2197
- updated_at : DateTime | @default | line 2198
- conversation_members_aid_agreements_conversation_id_applicant_idToconversation_members : conversation_members | @relation | line 2199
- direct_conversation_pairs : direct_conversation_pairs | @relation | line 2200
- conversation_members_aid_agreements_conversation_id_owner_idToconversation_members : conversation_members | @relation | line 2201
- resource_requests : resource_requests? | @relation | line 2202
- support_pledges : support_pledges? | @relation | line 2203
- aid_completion_rounds : aid_completion_rounds[] |  | line 2204
- Model attribute: index | line 2206
- Model attribute: index | line 2207
- Model attribute: index | line 2208
- Model attribute: index | line 2209
- Model attribute: index | line 2210

### model aid_social_interactions | apps/backend/prisma/schema.prisma:2214
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 2215
- support_id : BigInt? | @db.UnsignedBigInt | line 2216
- resource_id : BigInt? | @db.UnsignedBigInt | line 2217
- user_id : BigInt | @db.UnsignedBigInt | line 2218
- action : aid_social_interactions_action |  | line 2219
- created_at : DateTime | @default, @db.DateTime | line 2220
- donation_resources : donation_resources? | @relation | line 2221
- support_requests : support_requests? | @relation | line 2222
- users : users | @relation | line 2223
- Model attribute: unique | line 2225
- Model attribute: unique | line 2226
- Model attribute: index | line 2227

### model aid_completion_rounds | apps/backend/prisma/schema.prisma:2231
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 2232
- agreement_id : BigInt | @db.UnsignedBigInt | line 2233
- round_no : Int | @db.UnsignedInt | line 2234
- agreement_terms_hash : String | @db.Char | line 2235
- expected_snapshot : Json |  | line 2236
- owner_report : Json? |  | line 2237
- applicant_report : Json? |  | line 2238
- owner_reported_at : DateTime? |  | line 2239
- applicant_reported_at : DateTime? |  | line 2240
- status : aid_completion_rounds_status | @default | line 2241
- version : Int | @default, @db.UnsignedInt | line 2242
- applied_at : DateTime? |  | line 2243
- closed_at : DateTime? |  | line 2244
- created_at : DateTime | @default | line 2245
- updated_at : DateTime | @default | line 2246
- active_agreement_id : BigInt? | @unique, @db.UnsignedBigInt | line 2247
- aid_agreements : aid_agreements | @relation | line 2248
- Model attribute: unique | line 2250
- Model attribute: index | line 2251

### model campaign_contribution_config | apps/backend/prisma/schema.prisma:2254
- campaign_id : BigInt | @id, @db.UnsignedBigInt | line 2255
- campaign_type : campaign_contribution_config_campaign_type |  | line 2256
- target_amount : Decimal? | @db.Decimal | line 2257
- target_volunteers : Int? | @db.UnsignedInt | line 2258
- requirements : String? | @db.Text | line 2259
- created_at : DateTime | @default | line 2260
- updated_at : DateTime | @default | line 2261
- campaigns : campaigns | @relation | line 2262
- Model attribute: index | line 2264

### model campaign_media | apps/backend/prisma/schema.prisma:2267
- campaign_id : BigInt | @db.UnsignedBigInt | line 2268
- media_id : BigInt | @unique, @db.UnsignedBigInt | line 2269
- sort_order : Int | @db.UnsignedSmallInt | line 2270
- created_at : DateTime | @default | line 2271
- campaigns : campaigns | @relation | line 2272
- media_files : media_files | @relation | line 2273
- Model attribute: id | line 2275

### model campaign_demo_donations | apps/backend/prisma/schema.prisma:2279
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 2280
- campaign_id : BigInt | @db.UnsignedBigInt | line 2281
- user_id : BigInt | @db.UnsignedBigInt | line 2282
- amount : Int | @db.UnsignedInt | line 2283
- request_id : String | @db.Char | line 2284
- created_at : DateTime | @default | line 2285
- campaigns : campaigns | @relation | line 2286
- users : users | @relation | line 2287
- campaign_demo_referral_credits : campaign_demo_referral_credits? |  | line 2288
- Model attribute: unique | line 2290
- Model attribute: index | line 2291
- Model attribute: index | line 2292

### model campaign_demo_expenses | apps/backend/prisma/schema.prisma:2296
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 2297
- campaign_id : BigInt | @db.UnsignedBigInt | line 2298
- created_by : BigInt | @db.UnsignedBigInt | line 2299
- purpose : String | @db.VarChar | line 2300
- amount : Int | @db.UnsignedInt | line 2301
- request_id : String | @db.Char | line 2302
- created_at : DateTime | @default | line 2303
- campaigns : campaigns | @relation | line 2304
- users : users | @relation | line 2305
- Model attribute: unique | line 2307
- Model attribute: index | line 2308
- Model attribute: index | line 2309

### model campaign_demo_referral_credits | apps/backend/prisma/schema.prisma:2312
- donation_id : BigInt | @id, @db.UnsignedBigInt | line 2313
- referral_id : BigInt | @db.UnsignedBigInt | line 2314
- created_at : DateTime | @default | line 2315
- campaign_demo_donations : campaign_demo_donations | @relation | line 2316
- campaign_demo_referrals : campaign_demo_referrals | @relation | line 2317
- Model attribute: index | line 2319

### model campaign_demo_referrals | apps/backend/prisma/schema.prisma:2322
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 2323
- campaign_id : BigInt | @db.UnsignedBigInt | line 2324
- user_id : BigInt | @db.UnsignedBigInt | line 2325
- code : String | @unique, @db.Char | line 2326
- created_at : DateTime | @default | line 2327
- campaign_demo_referral_credits : campaign_demo_referral_credits[] |  | line 2328
- campaigns : campaigns | @relation | line 2329
- users : users | @relation | line 2330
- Model attribute: unique | line 2332
- Model attribute: index | line 2333

### model campaign_demo_volunteers | apps/backend/prisma/schema.prisma:2336
- campaign_id : BigInt | @db.UnsignedBigInt | line 2337
- user_id : BigInt | @db.UnsignedBigInt | line 2338
- status : campaign_demo_volunteers_status | @default | line 2339
- created_at : DateTime | @default | line 2340
- updated_at : DateTime | @default | line 2341
- campaigns : campaigns | @relation | line 2342
- users : users | @relation | line 2343
- Model attribute: id | line 2345
- Model attribute: index | line 2346
- Model attribute: index | line 2347

### model organization_followers | apps/backend/prisma/schema.prisma:2350
- organization_id : BigInt | @db.UnsignedBigInt | line 2351
- user_id : BigInt | @db.UnsignedBigInt | line 2352
- created_at : DateTime | @default | line 2353
- organizations : organizations | @relation | line 2354
- users : users | @relation | line 2355
- Model attribute: id | line 2357
- Model attribute: index | line 2358

### model resource_request_items | apps/backend/prisma/schema.prisma:2362
- id : BigInt | @id, @default, @db.UnsignedBigInt | line 2363
- request_id : BigInt | @db.UnsignedBigInt | line 2364
- resource_id : BigInt | @db.UnsignedBigInt | line 2365
- package_item_id : BigInt | @db.UnsignedBigInt | line 2366
- quantity_requested : Decimal | @db.Decimal | line 2367
- quantity_completed : Decimal | @default, @db.Decimal | line 2368
- created_at : DateTime | @default | line 2369
- updated_at : DateTime | @default | line 2370
- resource_package_items : resource_package_items | @relation | line 2371
- resource_requests : resource_requests | @relation | line 2372
- Model attribute: unique | line 2374
- Model attribute: index | line 2375
- Model attribute: index | line 2376

### enum ai_messages_sender | apps/backend/prisma/schema.prisma:2379
- Enum member: USER | line 2380
- Enum member: ASSISTANT | line 2381

### enum conversation_members_member_role | apps/backend/prisma/schema.prisma:2384
- Enum member: OWNER | line 2385
- Enum member: MEMBER | line 2386

### enum conversations_type | apps/backend/prisma/schema.prisma:2389
- Enum member: DIRECT | line 2390
- Enum member: GROUP | line 2391
- Enum member: COORDINATION | line 2392

### enum handover_media_purpose | apps/backend/prisma/schema.prisma:2395
- Enum member: EVIDENCE | line 2396
- Enum member: RECEIPT_PDF | line 2397

### enum appeal_reviews_action | apps/backend/prisma/schema.prisma:2400
- Enum member: REQUEST_INFO | line 2401
- Enum member: UPHOLD_APPEAL | line 2402
- Enum member: REJECT_APPEAL | line 2403
- Enum member: REOPEN | line 2404

### enum auth_tokens_token_type | apps/backend/prisma/schema.prisma:2407
- Enum member: VERIFY_EMAIL | line 2408
- Enum member: VERIFY_PHONE | line 2409
- Enum member: RESET_PASSWORD | line 2410

### enum handover_confirmations_participant_role | apps/backend/prisma/schema.prisma:2413
- Enum member: DONOR | line 2414
- Enum member: RECEIVER | line 2415
- Enum member: COORDINATOR | line 2416

### enum incident_confirmations_verdict | apps/backend/prisma/schema.prisma:2419
- Enum member: CONFIRMED | line 2420
- Enum member: DISPUTED | line 2421
- Enum member: RESOLVED | line 2422

### enum messages_message_type | apps/backend/prisma/schema.prisma:2425
- Enum member: TEXT | line 2426
- Enum member: MEDIA | line 2427
- Enum member: SYSTEM | line 2428

### enum organization_members_member_role | apps/backend/prisma/schema.prisma:2431
- Enum member: OWNER | line 2432
- Enum member: MANAGER | line 2433
- Enum member: MEMBER | line 2434

### enum area_coordinators_status | apps/backend/prisma/schema.prisma:2437
- Enum member: PENDING | line 2438
- Enum member: ACTIVE | line 2439
- Enum member: SUSPENDED | line 2440
- Enum member: REVOKED | line 2441

### enum handover_confirmations_decision | apps/backend/prisma/schema.prisma:2444
- Enum member: CONFIRMED | line 2445
- Enum member: DISPUTED | line 2446

### enum incident_updates_status_after | apps/backend/prisma/schema.prisma:2449
- Enum member: PENDING | line 2450
- Enum member: VERIFIED | line 2451
- Enum member: REJECTED | line 2452
- Enum member: RESOLVED | line 2453
- Enum member: EXPIRED | line 2454

### enum user_sessions_platform | apps/backend/prisma/schema.prisma:2457
- Enum member: WEB | line 2458
- Enum member: ANDROID | line 2459
- Enum member: IOS | line 2460

### enum users_status | apps/backend/prisma/schema.prisma:2463
- Enum member: PENDING | line 2464
- Enum member: ACTIVE | line 2465
- Enum member: SUSPENDED | line 2466
- Enum member: LOCKED | line 2467

### enum appeals_status | apps/backend/prisma/schema.prisma:2470
- Enum member: PENDING | line 2471
- Enum member: IN_REVIEW | line 2472
- Enum member: UPHELD | line 2473
- Enum member: REJECTED | line 2474
- Enum member: WITHDRAWN | line 2475

### enum message_reports_status | apps/backend/prisma/schema.prisma:2478
- Enum member: PENDING | line 2479
- Enum member: UPHELD | line 2480
- Enum member: DISMISSED | line 2481

### enum support_requests_priority | apps/backend/prisma/schema.prisma:2484
- Enum member: NORMAL | line 2485
- Enum member: HIGH | line 2486
- Enum member: URGENT | line 2487

### enum conversations_status | apps/backend/prisma/schema.prisma:2490
- Enum member: ACTIVE | line 2491
- Enum member: CLOSED | line 2492

### enum incidents_severity | apps/backend/prisma/schema.prisma:2495
- Enum member: LOW | line 2496
- Enum member: MEDIUM | line 2497
- Enum member: HIGH | line 2498

### enum media_files_visibility | apps/backend/prisma/schema.prisma:2501
- Enum member: PUBLIC | line 2502
- Enum member: PRIVATE | line 2503

### enum user_profiles_profile_visibility | apps/backend/prisma/schema.prisma:2506
- Enum member: PUBLIC | line 2507
- Enum member: PRIVATE | line 2508

### enum handover_appointments_status | apps/backend/prisma/schema.prisma:2511
- Enum member: PROPOSED | line 2512
- Enum member: CONFIRMED | line 2513
- Enum member: SUPERSEDED | line 2514
- Enum member: CANCELLED | line 2515
- Enum member: COMPLETED | line 2516

### enum support_pledges_status | apps/backend/prisma/schema.prisma:2519
- Enum member: PENDING | line 2520
- Enum member: APPROVED | line 2521
- Enum member: REJECTED | line 2522
- Enum member: IN_PROGRESS | line 2523
- Enum member: COMPLETED | line 2524
- Enum member: CANCELLED | line 2525

### enum incidents_status | apps/backend/prisma/schema.prisma:2528
- Enum member: PENDING | line 2529
- Enum member: VERIFIED | line 2530
- Enum member: REJECTED | line 2531
- Enum member: RESOLVED | line 2532
- Enum member: EXPIRED | line 2533

### enum user_mfa_methods_status | apps/backend/prisma/schema.prisma:2536
- Enum member: PENDING | line 2537
- Enum member: ACTIVE | line 2538
- Enum member: REVOKED | line 2539

### enum user_mfa_challenges_kind | apps/backend/prisma/schema.prisma:2542
- Enum member: BOOTSTRAP | line 2543
- Enum member: ENROLL | line 2544
- Enum member: LOGIN | line 2545
- Enum member: RECOVERY | line 2546

### enum user_mfa_challenges_platform | apps/backend/prisma/schema.prisma:2549
- Enum member: WEB | line 2550
- Enum member: ANDROID | line 2551
- Enum member: IOS | line 2552

### enum group_members_role | apps/backend/prisma/schema.prisma:2555
- Enum member: OWNER | line 2556
- Enum member: ADMIN | line 2557
- Enum member: MODERATOR | line 2558
- Enum member: MEMBER | line 2559

### enum group_moderation_logs_target_type | apps/backend/prisma/schema.prisma:2562
- Enum member: GROUP | line 2563
- Enum member: MEMBER | line 2564
- Enum member: POST | line 2565
- Enum member: COMMENT | line 2566
- Enum member: RULE | line 2567
- Enum member: INVITATION | line 2568

### enum group_invitations_status | apps/backend/prisma/schema.prisma:2571
- Enum member: PENDING | line 2572
- Enum member: ACCEPTED | line 2573
- Enum member: REJECTED | line 2574
- Enum member: CANCELLED | line 2575
- Enum member: EXPIRED | line 2576

### enum group_members_status | apps/backend/prisma/schema.prisma:2579
- Enum member: PENDING | line 2580
- Enum member: ACTIVE | line 2581
- Enum member: REJECTED | line 2582
- Enum member: BANNED | line 2583
- Enum member: LEFT | line 2584

### enum community_groups_visibility | apps/backend/prisma/schema.prisma:2587
- Enum member: PUBLIC | line 2588
- Enum member: PRIVATE | line 2589

### enum community_groups_join_policy | apps/backend/prisma/schema.prisma:2592
- Enum member: DIRECT | line 2593
- Enum member: REVIEW_REQUIRED | line 2594

### enum community_groups_post_policy | apps/backend/prisma/schema.prisma:2597
- Enum member: DIRECT | line 2598
- Enum member: REVIEW_REQUIRED | line 2599

### enum community_groups_status | apps/backend/prisma/schema.prisma:2602
- Enum member: ACTIVE | line 2603
- Enum member: SUSPENDED | line 2604
- Enum member: ARCHIVED | line 2605

### enum user_profile_details_nickname_visibility | apps/backend/prisma/schema.prisma:2608
- Enum member: PUBLIC | line 2609
- Enum member: PRIVATE | line 2610

### enum user_profile_details_gender_visibility | apps/backend/prisma/schema.prisma:2613
- Enum member: PUBLIC | line 2614
- Enum member: PRIVATE | line 2615

### enum user_profile_details_occupation_visibility | apps/backend/prisma/schema.prisma:2618
- Enum member: PUBLIC | line 2619
- Enum member: PRIVATE | line 2620

### enum user_profile_details_workplace_visibility | apps/backend/prisma/schema.prisma:2623
- Enum member: PUBLIC | line 2624
- Enum member: PRIVATE | line 2625

### enum user_profile_details_job_title_visibility | apps/backend/prisma/schema.prisma:2628
- Enum member: PUBLIC | line 2629
- Enum member: PRIVATE | line 2630

### enum user_profile_details_university_visibility | apps/backend/prisma/schema.prisma:2633
- Enum member: PUBLIC | line 2634
- Enum member: PRIVATE | line 2635

### enum user_profile_details_major_visibility | apps/backend/prisma/schema.prisma:2638
- Enum member: PUBLIC | line 2639
- Enum member: PRIVATE | line 2640

### enum user_profile_details_high_school_visibility | apps/backend/prisma/schema.prisma:2643
- Enum member: PUBLIC | line 2644
- Enum member: PRIVATE | line 2645

### enum user_profile_details_current_city_visibility | apps/backend/prisma/schema.prisma:2648
- Enum member: PUBLIC | line 2649
- Enum member: PRIVATE | line 2650

### enum user_profile_details_hometown_visibility | apps/backend/prisma/schema.prisma:2653
- Enum member: PUBLIC | line 2654
- Enum member: PRIVATE | line 2655

### enum user_profile_details_languages_visibility | apps/backend/prisma/schema.prisma:2658
- Enum member: PUBLIC | line 2659
- Enum member: PRIVATE | line 2660

### enum user_profile_details_interests_visibility | apps/backend/prisma/schema.prisma:2663
- Enum member: PUBLIC | line 2664
- Enum member: PRIVATE | line 2665

### enum user_profile_details_community_interests_visibility | apps/backend/prisma/schema.prisma:2668
- Enum member: PUBLIC | line 2669
- Enum member: PRIVATE | line 2670

### enum user_profile_details_website_url_visibility | apps/backend/prisma/schema.prisma:2673
- Enum member: PUBLIC | line 2674
- Enum member: PRIVATE | line 2675

### enum user_profile_details_github_url_visibility | apps/backend/prisma/schema.prisma:2678
- Enum member: PUBLIC | line 2679
- Enum member: PRIVATE | line 2680

### enum user_profile_details_facebook_url_visibility | apps/backend/prisma/schema.prisma:2683
- Enum member: PUBLIC | line 2684
- Enum member: PRIVATE | line 2685

### enum user_profile_details_linkedin_url_visibility | apps/backend/prisma/schema.prisma:2688
- Enum member: PUBLIC | line 2689
- Enum member: PRIVATE | line 2690

### enum group_role_permissions_role | apps/backend/prisma/schema.prisma:2693
- Enum member: ADMIN | line 2694
- Enum member: MODERATOR | line 2695
- Enum member: MEMBER | line 2696

### enum group_settings_post_audience | apps/backend/prisma/schema.prisma:2699
- Enum member: INHERIT | line 2700
- Enum member: STAFF_ONLY | line 2701
- Enum member: OWNER_ONLY | line 2702

### enum group_notification_preferences_notification_level | apps/backend/prisma/schema.prisma:2705
- Enum member: INHERIT | line 2706
- Enum member: ALL | line 2707
- Enum member: IMPORTANT | line 2708
- Enum member: OFF | line 2709

### enum group_role_permissions_permission_code | apps/backend/prisma/schema.prisma:2712
- Enum member: POST_CREATE | line 2713
- Enum member: COMMENT_CREATE | line 2714
- Enum member: MEMBER_INVITE | line 2715
- Enum member: MEMBER_REVIEW | line 2716
- Enum member: POST_MODERATE | line 2717
- Enum member: COMMENT_MODERATE | line 2718
- Enum member: POST_PIN | line 2719
- Enum member: POST_FEATURE | line 2720
- Enum member: POST_LOCK_COMMENTS | line 2721
- Enum member: MEMBER_RESTRICT | line 2722
- Enum member: MEMBER_REMOVE | line 2723
- Enum member: MEMBER_BAN | line 2724
- Enum member: RULE_MANAGE | line 2725
- Enum member: SETTINGS_MANAGE | line 2726
- Enum member: AUDIT_READ | line 2727
- Enum member: REPORT_REVIEW | line 2728
- Enum member: BYPASS_POST_REVIEW | line 2729

### enum group_settings_comment_audience | apps/backend/prisma/schema.prisma:2732
- Enum member: INHERIT | line 2733
- Enum member: STAFF_ONLY | line 2734
- Enum member: OWNER_ONLY | line 2735

### enum group_content_reports_target_type | apps/backend/prisma/schema.prisma:2738
- Enum member: POST | line 2739
- Enum member: COMMENT | line 2740

### enum group_member_restrictions_restriction_type | apps/backend/prisma/schema.prisma:2743
- Enum member: POST_BLOCK | line 2744
- Enum member: COMMENT_BLOCK | line 2745
- Enum member: REQUIRE_POST_REVIEW | line 2746

### enum group_role_permissions_decision | apps/backend/prisma/schema.prisma:2749
- Enum member: INHERIT | line 2750
- Enum member: ALLOW | line 2751
- Enum member: DENY | line 2752

### enum group_settings_invite_audience | apps/backend/prisma/schema.prisma:2755
- Enum member: INHERIT | line 2756
- Enum member: STAFF_ONLY | line 2757
- Enum member: OWNER_ONLY | line 2758

### enum group_content_reports_status | apps/backend/prisma/schema.prisma:2761
- Enum member: PENDING | line 2762
- Enum member: IN_REVIEW | line 2763
- Enum member: RESOLVED | line 2764
- Enum member: DISMISSED | line 2765

### enum user_messaging_settings_message_request_policy | apps/backend/prisma/schema.prisma:2768
- Enum member: FRIENDS_ONLY | line 2769
- Enum member: ALLOW_REQUESTS | line 2770

### enum friendships_status | apps/backend/prisma/schema.prisma:2773
- Enum member: PENDING | line 2774
- Enum member: ACCEPTED | line 2775
- Enum member: REJECTED | line 2776
- Enum member: CANCELLED | line 2777
- Enum member: REMOVED | line 2778

### enum message_reactions_reaction | apps/backend/prisma/schema.prisma:2781
- Enum member: LIKE | line 2782
- Enum member: LOVE | line 2783
- Enum member: HAHA | line 2784
- Enum member: WOW | line 2785
- Enum member: SAD | line 2786
- Enum member: ANGRY | line 2787

### enum direct_conversation_pairs_request_status | apps/backend/prisma/schema.prisma:2790
- Enum member: PENDING | line 2791
- Enum member: ACCEPTED | line 2792
- Enum member: REJECTED | line 2793
- Enum member: CANCELLED | line 2794

### enum aid_social_interactions_action | apps/backend/prisma/schema.prisma:2797
- Enum member: LIKE | line 2798
- Enum member: SAVE | line 2799

### enum aid_agreements_status | apps/backend/prisma/schema.prisma:2802
- Enum member: WAITING | line 2803
- Enum member: AGREED | line 2804
- Enum member: CANCELLED | line 2805

### enum aid_completion_rounds_status | apps/backend/prisma/schema.prisma:2808
- Enum member: WAITING | line 2809
- Enum member: DISPUTED | line 2810
- Enum member: NO_RECEIPT | line 2811
- Enum member: APPLIED_PARTIAL | line 2812
- Enum member: APPLIED_FULL | line 2813
- Enum member: VOID | line 2814

### enum campaign_contribution_config_campaign_type | apps/backend/prisma/schema.prisma:2817
- Enum member: FUNDRAISING | line 2818
- Enum member: VOLUNTEER | line 2819

### enum campaign_demo_volunteers_status | apps/backend/prisma/schema.prisma:2822
- Enum member: REGISTERED | line 2823
- Enum member: CANCELLED | line 2824

## Migration inventory and review markers

## Runtime database verification
- Local MySQL connection: NOT TESTED
- Production TiDB connection: NOT TESTED
- Actual schema parity: NOT VERIFIED
- Migration history parity: NOT VERIFIED
- Database data was not queried.
- No migration, seed or database write was executed.
