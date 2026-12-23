
using System;


namespace jumptest
{
   
    public interface IProcessUserLogic : IProcessLogic
    {
        // User-defined methods
    }

    public class ProcessUserLogic : ProcessLogic, IProcessUserLogic
    {
        public ProcessUserLogic()
        {
           
        }
        
    }
}

