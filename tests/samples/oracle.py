"""Prints the raw time and position of every FIT record, as decoded by fitdecode."""
import json
import sys

import fitdecode

FIT_EPOCH_SECONDS = 631_065_600


def records(path):
    found = []
    options = {"check_crc": fitdecode.CrcCheck.DISABLED, "error_handling": fitdecode.ErrorHandling.IGNORE}
    try:
        with fitdecode.FitReader(path, processor=None, **options) as reader:
            for frame in reader:
                if isinstance(frame, fitdecode.FitDataMessage) and frame.global_mesg_num == 20:
                    found.append([raw(frame, 253), raw(frame, 0), raw(frame, 1)])
    except fitdecode.FitError:
        return found
    return found


def raw(frame, number):
    values = [field.raw_value for field in frame.fields if field.def_num == number and is_native(field, number)]
    return values[0] if values else None


def is_native(field, number):
    is_compressed_time = field.is_expanded and number == 253
    return is_compressed_time or isinstance(field.field_def, fitdecode.types.FieldDefinition)


print(json.dumps({path: records(path) for path in sys.argv[1:]}))
