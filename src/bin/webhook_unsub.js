const WH = require('../bin/models/webhook');
const Session = require('../bin/models/session');
const Webhook = require("../bin/mist_webhook");
const Token = require("../bin/mist_token");
const Webhook_functions = require("./webhook_common");

/*================================================================
 STOP SESSION FUNCTIONS
================================================================*/
function _delete_org_config_and_token(org_id, cb) {
    WH.findOne({ org_id: org_id }).then(db_data => {
        if (!db_data) cb("Webhook not found in the DB")
        else Webhook.delete(db_data, db_data.webhook_id, (err) => {
            if (err) cb("Error when deleting the Webhook configuration from the Org")
            else Token.delete(db_data, db_data.apitoken_id, (err) => {
                if (err) cb("Error when deleting the Token from the Org")
                else cb(null)
            })
        })
    }).catch(() => cb("Error when requesting the DB"));
}

function _update_topics_configuration(db_sessions, session_id, org_id, cb) {
    let topics_in_use = [];
    db_sessions.forEach(session => {
        if (session.session_id != session_id) {
            session.topics.forEach(topic => {
                if (!topics_in_use.includes(topic)) {
                    topics_in_use.push(topic)
                }
            })
        }
    })
    WH.findOne({ org_id: org_id }).then(db_data => {
        if (!db_data) {
            cb("Session not found")
        } else {
            Webhook_functions.update_topics({
                    host: db_data.host,
                    apitoken: db_data.apitoken
                },
                org_id,
                db_data,
                topics_in_use,
                err => {
                    if (err) {
                        console.log(err);
                        cb("Error when updating the Webhook configuration in the Org");
                    } else cb()
                }
            )
        }
    }).catch(cb);
}

function _update_org_topics_on_stop(session_id, org_id, cb) {
    // Get all the sessions for the same org_id with different session_id.
    // If none, delete the webhook
    // otherwise, update the webhook to keep only the required topics    
    Session.find({ org_id: org_id, session_id: { $ne: session_id } }).then(db_sessions => {
        if (db_sessions.length == 0) {
            _delete_org_config_and_token(org_id, (err) => {
                if (err) cb(err);
                else WH.deleteOne({ org_id: org_id }).then(() => cb()).catch(cb);
            });
        } else _update_topics_configuration(db_sessions, session_id, org_id, (err) => cb(err))
    }).catch(err => {
        console.log("Unable to retrieve the sessions from DB for org_id" + org_id + ". Error: " + err);
        cb("Error when retrieving the sessions information from the DB");
    });
}

/**
 * Stop all the sessions for a user and remove the corresponding settings from Mist and DB
 * @param {String} session_id - session_id (generated for each new websocket session)
 * @param {Array} callback(err, success) - ({org_id, message}, org_id)
 *  */
module.exports.all_orgs = function(session_id, cb) {
    Session.find({ session_id: session_id }).then(db_sessions => {
        if (db_sessions.length == 0) {
            console.log("Unable to retrieve the info from DB for session_id " + session_id + ". Not found ")
            cb("Unable to retrieve the info from the DB")
        } else {
            db_sessions.forEach(db_session => {
                _update_org_topics_on_stop(db_session.session_id, db_session.org_id, err => {
                    if (err) cb(err, db_session.org_id, db_session.topics)
                    else Session.deleteOne({ _id: db_session._id })
                        .then(() => cb(null, db_session.org_id, db_session.topics))
                        .catch(err => cb(err, db_session.org_id, db_session.topics));
                })
            })
        }
    }).catch(err => {
        console.log(err);
        cb("Error when retrieving info from the DB");
    });
}


/**
 * Stop sessions for a user and remove the corresponding settings from Mist and DB
 * @param {String} session_id - session_id (generated for each new websocket session)
 * @param {Array} org_ids - list of orgs to unsub
 * @param {Array} callback(err, org_id) - (message, org_id)
 *  */
module.exports.orgs = function(session_id, org_ids, cb) {
    org_ids.forEach(org_id => {
        Session.findOne({ session_id: session_id, org_id: org_id }).then(db_session => {
            if (!db_session) {
                console.log("Unable to retrieve the info from DB for session_id " + session_id + ". Not found ")
                cb("Unable to retrieve the info from the DB")
            } else _update_org_topics_on_stop(session_id, org_id, err => {
                if (err) cb(err, db_session.org_id, db_session.topics)
                else Session.deleteOne({ _id: db_session._id })
                    .then(() => cb(null, org_id, db_session.topics))
                    .catch(err => cb(err, org_id, db_session.topics));
            })
        }).catch(err => {
            console.log(err);
            cb("Error when retrieving info from the DB");
        });
    })
}


module.exports.clean = function(org_id) {
    _delete_org_config_and_token(org_id, err => {
        if (err) console.error("Unable to clean webhook for org " + org_id, err);
        else WH.deleteOne({ org_id }).catch(dbError => console.error("Unable to remove webhook from DB", dbError));
    });
}