
using System;


namespace jumptest
{
   
    public interface IScheduleUserLogic : IScheduleLogic
    {
        // User-defined methods
    }

    public class ScheduleUserLogic : ScheduleLogic, IScheduleUserLogic
    {
        public ScheduleUserLogic()
        {
           
        }
        
    }
}

