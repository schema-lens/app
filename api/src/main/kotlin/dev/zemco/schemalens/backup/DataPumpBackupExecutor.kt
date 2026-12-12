package dev.zemco.schemalens.backup

import org.springframework.core.io.Resource
import org.slf4j.LoggerFactory
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.stereotype.Component
import javax.sql.DataSource

@Component
class DataPumpBackupExecutor(
    private val jdbcTemplate: JdbcTemplate,
    private val dataSource: DataSource,
) : BackupExecutor {

    override fun dumpSchema(directoryName: String, dumpFileName: String, logFileName: String, jobName: String) {
        LOGGER.info(
            "Starting Oracle Data Pump export jobName='{}', directoryName='{}', dumpFileName='{}', logFileName='{}'",
            jobName,
            directoryName,
            dumpFileName,
            logFileName,
        )

        jdbcTemplate.update(
            EXPORT_SCHEMA_SQL,
            jobName,
            dumpFileName,
            directoryName,
            logFileName,
            directoryName,
        )

        LOGGER.info("Finished Oracle Data Pump export jobName='{}'", jobName)
    }

    override fun cleanupInterruptedJob(jobName: String): Boolean {
        if (!dataPumpJobExists(jobName)) {
            LOGGER.info("Skipped cleanup for missing Oracle Data Pump jobName='{}'", jobName)
            return false
        }

        jdbcTemplate.update(STOP_JOB_SQL, jobName)
        LOGGER.info("Stopped interrupted Oracle Data Pump jobName='{}'", jobName)
        return true
    }

    override fun getFileSize(directoryName: String, fileName: String): Long? =
        oracleDirectoryFiles(directoryName).size(fileName)

    override fun getFile(directoryName: String, fileName: String): Resource? =
        oracleDirectoryFiles(directoryName).resource(fileName)

    override fun deleteFileIfExists(directoryName: String, fileName: String): Boolean =
        oracleDirectoryFiles(directoryName).deleteIfExists(fileName)

    private fun oracleDirectoryFiles(directoryName: String): OracleDirectoryFiles =
        OracleDirectoryFiles(directoryName, jdbcTemplate, dataSource)

    private fun dataPumpJobExists(jobName: String): Boolean =
        (jdbcTemplate.queryForObject(DATA_PUMP_JOB_EXISTS_SQL, Int::class.java, jobName) ?: 0) > 0

    companion object {
        private val LOGGER = LoggerFactory.getLogger(DataPumpBackupExecutor::class.java)
        private const val DATA_PUMP_JOB_EXISTS_SQL = "SELECT COUNT(*) FROM USER_DATAPUMP_JOBS WHERE JOB_NAME = ?"

        private val EXPORT_SCHEMA_SQL = $$"""
            DECLARE
              v_job_name CONSTANT VARCHAR2(128) := ?;
              v_handle NUMBER;
              v_job_state VARCHAR2(30);
              v_status KU$_STATUS;
              v_errors VARCHAR2(4000 CHAR);
            BEGIN
              BEGIN
                v_handle := DBMS_DATAPUMP.OPEN(
                  operation => 'EXPORT',
                  job_mode => 'SCHEMA',
                  job_name => v_job_name
                );

                DBMS_DATAPUMP.ADD_FILE(
                  handle => v_handle,
                  filename => ?,
                  directory => ?,
                  filetype => DBMS_DATAPUMP.KU$_FILE_TYPE_DUMP_FILE,
                  reusefile => 0
                );
                DBMS_DATAPUMP.ADD_FILE(
                  handle => v_handle,
                  filename => ?,
                  directory => ?,
                  filetype => DBMS_DATAPUMP.KU$_FILE_TYPE_LOG_FILE,
                  reusefile => 0
                );

                DBMS_DATAPUMP.METADATA_FILTER(
                  handle => v_handle,
                  name => 'SCHEMA_EXPR',
                  value => 'IN (''' || USER || ''')'
                );

                DBMS_DATAPUMP.SET_PARAMETER(
                  handle => v_handle,
                  name => 'FLASHBACK_TIME',
                  value => 'SYSTIMESTAMP'
                );

                DBMS_DATAPUMP.SET_PARAMETER(
                  handle => v_handle,
                  name => 'COMPRESSION',
                  value => 'METADATA_ONLY'
                );

                DBMS_DATAPUMP.START_JOB(v_handle);

                LOOP
                  DBMS_DATAPUMP.GET_STATUS(
                    handle => v_handle,
                    mask => DBMS_DATAPUMP.KU$_STATUS_JOB_ERROR,
                    timeout => -1,
                    job_state => v_job_state,
                    status => v_status
                  );
                  IF v_status.error IS NOT NULL THEN
                    FOR i IN 1 .. v_status.error.COUNT LOOP
                      v_errors := SUBSTR(v_errors || CHR(10) || v_status.error(i).logtext, 1, 4000);
                    END LOOP;
                  END IF;
                  EXIT WHEN v_job_state IN ('COMPLETED', 'STOPPED');
                END LOOP;
              EXCEPTION
                WHEN OTHERS THEN
                  v_errors := SUBSTR(v_errors || CHR(10) || DBMS_UTILITY.FORMAT_ERROR_STACK, 1, 4000);
              END;

              IF v_job_state = 'COMPLETED' THEN
                DBMS_DATAPUMP.DETACH(v_handle);
              ELSIF v_handle IS NOT NULL THEN
                BEGIN
                  BEGIN
                    DBMS_DATAPUMP.STOP_JOB(v_handle, 1, 0);
                  EXCEPTION
                    WHEN OTHERS THEN
                      -- job that stopped on its own no longer accepts the handle
                      v_handle := DBMS_DATAPUMP.ATTACH(v_job_name, USER);
                      DBMS_DATAPUMP.STOP_JOB(v_handle, 1, 0);
                  END;
                EXCEPTION
                  WHEN OTHERS THEN
                    v_errors := SUBSTR(v_errors || CHR(10) || 'Failed to remove the job: ' || SQLERRM, 1, 4000);
                END;
              END IF;

              IF v_job_state IS NULL OR v_job_state <> 'COMPLETED' OR v_errors IS NOT NULL THEN
                RAISE_APPLICATION_ERROR(
                  -20000,
                  'Oracle Data Pump job ' || v_job_name || ' failed in state ' || NVL(v_job_state, 'UNDEFINED') || ':' || v_errors
                );
              END IF;
            END;
            """.trimIndent()

        private val STOP_JOB_SQL = $$"""
            DECLARE
              v_handle NUMBER;
            BEGIN
              v_handle := DBMS_DATAPUMP.ATTACH(job_name => ?);
              DBMS_DATAPUMP.STOP_JOB(v_handle, 1, 0);
            EXCEPTION
              WHEN OTHERS THEN
                IF v_handle IS NOT NULL THEN
                  BEGIN
                    DBMS_DATAPUMP.DETACH(v_handle);
                  EXCEPTION
                    WHEN OTHERS THEN NULL;
                  END;
                END IF;

                IF SQLCODE <> -31626 THEN
                  RAISE;
                END IF;
            END;
            """.trimIndent()
    }
}
